/* sound.js — все звуки сайта синтезируются в браузере (Web Audio), никаких аудиофайлов: работает и без интернета.
   HL.sound.play('pour' | 'bubble' | 'fizz' | 'hiss' | 'boom' | 'pop' | 'whoosh' | 'crackle' | 'roar' | 'chime' | 'sparkle' | 'tap', { dur, gain })
   Длинные звуки возвращают объект с методом stop(). Кнопка с динамиком в шапке выключает всё; выбор запоминается. */
(function (G) {
  'use strict';
  var HL = G.HL = G.HL || {};
  var AC = G.AudioContext || G.webkitAudioContext;
  var ctx = null, master = null, noiseBuf = null, live = [];
  var on = true;
  try { on = localStorage.getItem('hl-sound') !== 'off'; } catch (e) { /* ok */ }

  function init() {
    if (!AC) return false;
    if (!ctx) {
      try { ctx = new AC(); } catch (e) { return false; }
      var comp = ctx.createDynamicsCompressor();
      master = ctx.createGain(); master.gain.value = 0.7;
      master.connect(comp); comp.connect(ctx.destination);
      var n = Math.floor(ctx.sampleRate * 2);
      noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.setValueAtTime(Math.max(0.0002, peak), t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }
  /* шум через фильтр: основа шипения, треска, взрывов */
  function noise(t, dur, type, freq, q, peak, a, rel) {
    var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    var f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    var g = ctx.createGain();
    env(g, t, a || 0.01, peak, Math.max(0, dur - (a || 0.01) - (rel || 0.1)), rel || 0.1);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
    live.push(src);
    src.onended = function () { var k = live.indexOf(src); if (k >= 0) live.splice(k, 1); g.disconnect(); };
    return { f: f, g: g, src: src };
  }
  function tone(t, f0, f1, dur, peak, type, a) {
    var o = ctx.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    var g = ctx.createGain();
    env(g, t, a || 0.008, peak, 0, dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.1);
    live.push(o);
    o.onended = function () { var k = live.indexOf(o); if (k >= 0) live.splice(k, 1); g.disconnect(); };
    return o;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  var SOUNDS = {
    tap: function (t) { tone(t, 620, 940, 0.07, 0.09, 'sine'); },
    bubble: function (t, o) { var f = rnd(260, 620); tone(t, f, f * rnd(1.7, 2.4), rnd(0.05, 0.09), (o.gain || 1) * 0.09); },
    chime: function (t) { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(t + i * 0.085, f, f, 0.55, 0.11, 'triangle'); tone(t + i * 0.085, f * 2, f * 2, 0.3, 0.025); }); },
    sparkle: function (t, o) { for (var i = 0; i < 6; i++) { var f = rnd(1900, 4200); tone(t + rnd(0, (o.dur || 0.5)), f, f * 0.98, 0.18, 0.035); } },
    pour: function (t, o) {
      var dur = o.dur || 0.8, n = noise(t, dur, 'bandpass', 700, 1.4, 0.22 * (o.gain || 1), 0.06, 0.2);
      n.f.frequency.exponentialRampToValueAtTime(1700, t + dur);
      for (var i = 0; i < 7; i++) SOUNDS.bubble(t + rnd(0.05, dur), { gain: 0.7 });
    },
    hiss: function (t, o) { noise(t, o.dur || 1.5, 'bandpass', 5200, 0.7, 0.13 * (o.gain || 1), 0.12, 0.45); },
    fizz: function (t, o) {
      var dur = o.dur || 2.5, k = o.gain || 1, i;
      noise(t, dur, 'highpass', 4200, 0.6, 0.075 * k, 0.15, 0.6);
      for (i = 0; i < dur * 16; i++) SOUNDS.bubble(t + rnd(0, dur), { gain: 0.35 * k });
    },
    roar: function (t, o) {
      var dur = o.dur || 3, k = o.gain || 1;
      var n = noise(t, dur, 'lowpass', 520, 0.9, 0.3 * k, 0.25, 0.7);
      var lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = rnd(7, 11); lg.gain.value = 180; lfo.connect(lg); lg.connect(n.f.frequency);
      lfo.start(t); lfo.stop(t + dur);
    },
    crackle: function (t, o) {
      var dur = o.dur || 2.5, rate = o.rate || 22, k = o.gain || 1, i;
      for (i = 0; i < dur * rate; i++) noise(t + rnd(0, dur), 0.03, 'bandpass', rnd(1500, 6500), 2.5, rnd(0.05, 0.28) * k, 0.002, 0.025);
    },
    whoosh: function (t, o) {
      var dur = o.dur || 0.9, n = noise(t, dur, 'bandpass', 260, 1.1, 0.3 * (o.gain || 1), dur * 0.45, dur * 0.5);
      n.f.frequency.exponentialRampToValueAtTime(2400, t + dur * 0.5);
      n.f.frequency.exponentialRampToValueAtTime(320, t + dur);
    },
    pop: function (t, o) { noise(t, 0.16, 'bandpass', 1100, 0.8, 0.5 * (o.gain || 1), 0.002, 0.14); tone(t, 260, 60, 0.18, 0.3 * (o.gain || 1)); },
    boom: function (t, o) {
      var k = o.gain || 1;
      noise(t, 0.14, 'highpass', 900, 0.5, 0.55 * k, 0.002, 0.1);
      var n = noise(t, 1.5, 'lowpass', 900, 0.7, 0.75 * k, 0.004, 1.3);
      n.f.frequency.exponentialRampToValueAtTime(90, t + 1.2);
      tone(t, 130, 32, 0.9, 0.7 * k);
    }
  };

  var S = HL.sound = {
    get on() { return on; },
    set: function (v) {
      on = !!v;
      try { localStorage.setItem('hl-sound', on ? 'on' : 'off'); } catch (e) { /* ok */ }
      if (!on) S.stopAll();
      if (G.document) G.document.dispatchEvent(new CustomEvent('hl:sound', { detail: on }));
    },
    /* вызывать из обработчика нажатия: браузеры разрешают звук только после действия пользователя */
    unlock: function () { if (on) init(); },
    play: function (name, opts) {
      if (!on || !SOUNDS[name] || !init()) return;
      /* пока пользователь ничего не нажал, контекст «спит»: не копим звуки, чтобы они не грянули все разом */
      if (ctx.state !== 'running' && !(G.navigator && G.navigator.userActivation && G.navigator.userActivation.isActive)) return;
      try { SOUNDS[name](ctx.currentTime + 0.01 + ((opts && opts.delay) || 0), opts || {}); } catch (e) { /* звук не обязателен */ }
    },
    stopAll: function () {
      live.slice().forEach(function (s) { try { s.stop(); } catch (e) { /* ok */ } });
      live = [];
    }
  };
  if (G.document) {
    G.document.addEventListener('pointerdown', function () { S.unlock(); }, { capture: true, passive: true });
    G.document.addEventListener('visibilitychange', function () { if (G.document.hidden) S.stopAll(); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
