/* Web Audio 程序化音频引擎：≥10 音效 + 2 段循环音乐，总线限幅，不支持时整体静默降级。
   浏览器暴露 window.MathGameAudio；Node 下可 require 读取名称清单用于资源门禁测试。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.MathGameAudio = factory(root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var SFX_NAMES = [
    'click', 'correct1', 'correct2', 'correct3', 'wrong', 'star',
    'whoosh', 'fanfare', 'unlock', 'confetti', 'leave', 'mute'
  ];
  var MUSIC_NAMES = ['calm', 'celebrate'];
  var MAX_VOICES = 8;

  function create() {
    var AC = root.AudioContext || root.webkitAudioContext;
    var ctx = null;
    var master = null;
    var musicBus = null;
    var voices = 0;
    var sfxOn = true;
    var musicOn = true;
    var muted = false;
    var started = false;
    var musicTimer = null;
    var musicName = null;
    var step = 0;
    var tick = 0;

    function ensure() {
      if (ctx) return ctx;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.85;
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.knee.value = 24;
        comp.ratio.value = 6;
        comp.attack.value = 0.003;
        comp.release.value = 0.25;
        musicBus = ctx.createGain();
        musicBus.gain.value = 0.4;
        musicBus.connect(master);
        master.connect(comp);
        comp.connect(ctx.destination);
      } catch (e) {
        ctx = null;
        return null;
      }
      return ctx;
    }

    function unlock() {
      var c = ensure();
      if (!c) return false;
      started = true;
      if (c.state === 'suspended' && c.resume) c.resume();
      return true;
    }

    function fresh() {
      if (!started) return null;
      return ensure();
    }

    function schedule(t0, freq, dur, peak, type) {
      var c = ensure();
      if (!c) return;
      if (voices >= MAX_VOICES) return;
      try {
        var o = c.createOscillator();
        var g = c.createGain();
        o.type = type || 'sine';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g);
        g.connect(master);
        voices++;
        o.onended = function () { voices = Math.max(0, voices - 1); };
        o.start(t0);
        o.stop(t0 + dur + 0.02);
      } catch (e) { /* 静默降级 */ }
    }

    function seq(notes, type, peak) {
      var c = fresh();
      if (!c) return;
      var base = c.currentTime + 0.01;
      for (var i = 0; i < notes.length; i++) {
        schedule(base + notes[i][0], notes[i][1], notes[i][2], peak || 0.14, type);
      }
    }

    function noise(dur, peak) {
      var c = fresh();
      if (!c || voices >= MAX_VOICES) return;
      try {
        var len = Math.floor(c.sampleRate * dur);
        var buf = c.createBuffer(1, len, c.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        var src = c.createBufferSource();
        src.buffer = buf;
        var g = c.createGain();
        g.gain.value = peak || 0.06;
        var filter = c.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1400;
        src.connect(filter); filter.connect(g); g.connect(master);
        voices++;
        src.onended = function () { voices = Math.max(0, voices - 1); };
        src.start();
      } catch (e) { /* 静默 */ }
    }

    function play(name) {
      if (!sfxOn || muted) return;
      var c = fresh();
      if (!c) return;
      switch (name) {
        case 'click': seq([[0, 660, 0.07]], 'triangle', 0.09); break;
        case 'correct1': seq([[0, 523.25, 0.18], [0.09, 783.99, 0.22]], 'sine', 0.13); break;
        case 'correct2': seq([[0, 587.33, 0.18], [0.09, 880, 0.22]], 'sine', 0.13); break;
        case 'correct3': seq([[0, 659.25, 0.18], [0.09, 987.77, 0.22]], 'sine', 0.13); break;
        case 'wrong': seq([[0, 311.13, 0.22], [0.09, 261.63, 0.26]], 'sine', 0.09); break;
        case 'star': seq([[0, 1046.5, 0.14], [0.07, 1318.5, 0.16]], 'triangle', 0.1); break;
        case 'whoosh': noise(0.28, 0.05); break;
        case 'fanfare': seq([[0, 523.25, 0.16], [0.12, 659.25, 0.16], [0.24, 783.99, 0.16], [0.36, 1046.5, 0.3]], 'sine', 0.13); break;
        case 'unlock': seq([[0, 659.25, 0.16], [0.12, 987.77, 0.3]], 'triangle', 0.12); break;
        case 'confetti': noise(0.5, 0.06); seq([[0.05, 880, 0.2], [0.25, 1174.66, 0.25]], 'sine', 0.1); break;
        case 'leave': seq([[0, 440, 0.14], [0.08, 330, 0.2]], 'sine', 0.08); break;
        case 'mute': seq([[0, 740, 0.08]], 'square', 0.05); break;
        default: break;
      }
    }

    function repeatNotes(base, times) {
      var out = [];
      for (var t = 0; t < times; t++) {
        for (var i = 0; i < base.length; i++) out.push(base[i]);
      }
      return out;
    }
    // 每段循环约 72s（60–90s 范围内），由短动机重复拼成，步进节拍无缝循环。
    var CALM_MOTIF = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392, 440, 523.25, 587.33, 523.25];
    var CELEBRATE_MOTIF = [659.25, 783.99, 1046.5, 783.99, 880, 1046.5, 1318.5, 1046.5, 880, 987.77, 1174.66, 987.77];
    var MUSIC = {
      calm: { stepDur: 0.75, notes: repeatNotes(CALM_MOTIF, 8) },
      celebrate: { stepDur: 0.6, notes: repeatNotes(CELEBRATE_MOTIF, 10) }
    };

    function musicStep() {
      if (!musicOn || muted || !started) return;
      var c = ensure();
      if (!c || !musicName) return;
      var m = MUSIC[musicName];
      var n = m.notes[step % m.notes.length];
      var t0 = c.currentTime + 0.02;
      // 低音量垫底，避免与音效冲突
      schedule(t0, n / 2, m.stepDur * 0.9, 0.05, 'sine');
      step++;
    }

    function startMusic(name) {
      if (!MUSIC_NAMES.indexOf || MUSIC_NAMES.indexOf(name) === -1) name = 'calm';
      musicName = name;
      if (!musicOn || muted) return;
      if (musicTimer) return;
      step = 0;
      musicStep();
      musicTimer = setInterval(musicStep, Math.round(MUSIC[name].stepDur * 1000));
    }

    function stopMusic() {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    }

    function setSfx(on) { sfxOn = !!on; if (!sfxOn && ctx) { /* 后续 tone 检查 */ } }
    function setMusic(on) { musicOn = !!on; if (!musicOn) stopMusic(); }
    function setMuted(m) { muted = !!m; if (muted) stopMusic(); }
    function pause() { stopMusic(); if (ctx && ctx.suspend) { try { ctx.suspend(); } catch (e) {} } }
    function resume() { if (ctx && ctx.resume && started) { try { ctx.resume(); } catch (e) {} if (musicName && musicOn && !muted) startMusic(musicName); } }
    function isStarted() { return started; }

    return {
      unlock: unlock, play: play,
      startMusic: startMusic, stopMusic: stopMusic,
      setSfx: setSfx, setMusic: setMusic, setMuted: setMuted,
      pause: pause, resume: resume, isStarted: isStarted
    };
  }

  return { SFX_NAMES: SFX_NAMES, MUSIC_NAMES: MUSIC_NAMES, create: create };
});
