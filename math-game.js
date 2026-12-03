(function () {
  'use strict';

  var L = window.MathGameLogic;

  var COLORS = {
    triangle: '#2f9bf0',
    star: '#9aa0a6',
    handbag: '#b5763f',
    flame: '#ff5a5f',
    blob: '#ffc61a',
    square: '#8b9096'
  };

  var FACE = {
    triangle: { x: 50, y: 62 },
    star: { x: 50, y: 50 },
    handbag: { x: 50, y: 66 },
    flame: { x: 50, y: 60 },
    blob: { x: 50, y: 52 },
    square: { x: 50, y: 50 }
  };

  var els = {
    startScreen: document.getElementById('startScreen'),
    playScreen: document.getElementById('playScreen'),
    endScreen: document.getElementById('endScreen'),
    startBtn: document.getElementById('startBtn'),
    againBtn: document.getElementById('againBtn'),
    soundBtn: document.getElementById('soundBtn'),
    parade: document.getElementById('parade'),
    endParade: document.getElementById('endParade'),
    endStars: document.getElementById('endStars'),
    dots: document.getElementById('dots'),
    scoreIco: document.getElementById('scoreIco'),
    starNum: document.getElementById('starNum'),
    prompt: document.getElementById('prompt'),
    board: document.getElementById('board'),
    choices: document.getElementById('choices'),
    toast: document.getElementById('toast'),
    fx: document.getElementById('fx')
  };

  var TOTAL_QUESTIONS = 5;
  var state = {
    session: [],
    index: 0,
    stars: 0,
    answered: [],
    locked: false,
    audioOn: true,
    shapeCursor: 0,
    timer: null,
    toastTimer: null
  };

  var actx = null;

  /* ---------- 自绘角色（内联 SVG） ---------- */
  function starPoints(cx, cy, outer, inner, spikes) {
    var pts = [];
    for (var i = 0; i < spikes * 2; i++) {
      var r = i % 2 ? inner : outer;
      var a = (Math.PI * 2 * i) / (spikes * 2) - Math.PI / 2;
      pts.push((cx + Math.cos(a) * r).toFixed(1) + ',' + (cy + Math.sin(a) * r).toFixed(1));
    }
    return pts.join(' ');
  }

  function bodyMarkup(shape) {
    var c = COLORS[shape];
    switch (shape) {
      case 'triangle':
        return '<path d="M50 11 Q55 11 59 19 L88 74 Q92 83 82 83 L18 83 Q8 83 12 74 L41 19 Q45 11 50 11 Z" fill="' + c + '"/>';
      case 'star':
        return '<polygon points="' + starPoints(50, 50, 47, 35, 12) + '" fill="' + c + '"/>';
      case 'handbag':
        return '<path d="M34 34 Q34 13 50 13 Q66 13 66 34 L61 34 Q61 20 50 20 Q39 20 39 34 Z" fill="' + c + '"/>' +
          '<path d="M23 40 Q23 32 31 32 L69 32 Q77 32 77 40 L84 84 Q85 92 77 92 L23 92 Q15 92 16 84 Z" fill="' + c + '"/>';
      case 'flame':
        return '<path d="M50 8 C57 26 82 33 82 58 C82 78 68 92 50 92 C32 92 18 78 18 58 C18 34 43 26 50 8 Z" fill="' + c + '"/>';
      case 'blob':
        return '<circle cx="50" cy="52" r="41" fill="' + c + '"/>';
      case 'square':
        return '<path d="M23 13 L77 13 Q86 13 86 22 L86 78 Q86 87 77 87 L23 87 Q14 87 14 78 L14 22 Q14 13 23 13 Z" fill="' + c + '"/>';
      default:
        return '';
    }
  }

  function faceMarkup(shape, mood) {
    var f = FACE[shape];
    var cx = f.x;
    var cy = f.y;
    var dx = 12;
    var rx = 9.4;
    var ry = 10.4;
    var pupil = 4.9;
    var m = '<g fill="#ffffff">';
    if (mood === 'doubt') {
      m += '<ellipse cx="' + (cx - dx) + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/>';
      m += '<ellipse cx="' + (cx + dx) + '" cy="' + cy + '" rx="' + rx + '" ry="' + (ry * 0.62) + '"/>';
      m += '</g>';
      m += '<circle cx="' + (cx - dx - 2) + '" cy="' + (cy - 2) + '" r="' + pupil + '" fill="#111"/>';
      m += '<circle cx="' + (cx + dx + 2) + '" cy="' + (cy - 1) + '" r="' + (pupil * 0.9) + '" fill="#111"/>';
      m += '<path d="M' + (cx - 6) + ' ' + (cy + 18) + ' q6 -3 12 0" fill="none" stroke="#111" stroke-width="3.2" stroke-linecap="round"/>';
      return m;
    }
    m += '<ellipse cx="' + (cx - dx) + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/>';
    m += '<ellipse cx="' + (cx + dx) + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/>';
    m += '</g>';
    var py = mood === 'happy' ? cy - 2 : cy;
    m += '<circle cx="' + (cx - dx) + '" cy="' + py + '" r="' + pupil + '" fill="#111"/>';
    m += '<circle cx="' + (cx + dx) + '" cy="' + py + '" r="' + pupil + '" fill="#111"/>';
    if (mood === 'happy') {
      m += '<path d="M' + (cx - 9) + ' ' + (cy + 15) + ' Q' + cx + ' ' + (cy + 31) + ' ' + (cx + 9) + ' ' + (cy + 15) + ' Q' + cx + ' ' + (cy + 21) + ' ' + (cx - 9) + ' ' + (cy + 15) + ' Z" fill="#111"/>';
    } else {
      m += '<path d="M' + (cx - 6) + ' ' + (cy + 18) + ' Q' + cx + ' ' + (cy + 23) + ' ' + (cx + 6) + ' ' + (cy + 18) + '" fill="none" stroke="#111" stroke-width="3.2" stroke-linecap="round"/>';
    }
    return m;
  }

  function characterSvg(shape, mood) {
    return '<svg class="char" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
      bodyMarkup(shape) + faceMarkup(shape, mood) + '</svg>';
  }

  function starSvg(color) {
    return '<svg class="star-svg" viewBox="0 0 100 100" aria-hidden="true"><polygon points="' +
      starPoints(50, 52, 46, 20, 5) + '" fill="' + color + '"/></svg>';
  }

  function arrowIcon(dir) {
    var d = dir === 'left' ? 'M64 18 L28 50 L64 82 Z' : 'M36 18 L72 50 L36 82 Z';
    return '<svg class="ico" viewBox="0 0 100 100" aria-hidden="true"><path d="' + d + '" fill="currentColor"/></svg>';
  }

  function equalIcon() {
    return '<svg class="ico" viewBox="0 0 100 100" aria-hidden="true">' +
      '<rect x="24" y="34" width="52" height="12" rx="6" fill="currentColor"/>' +
      '<rect x="24" y="54" width="52" height="12" rx="6" fill="currentColor"/></svg>';
  }

  function speakerIcon(on) {
    var waves = on
      ? '<path d="M62 34 q14 16 0 32" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M72 26 q24 24 0 48" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>'
      : '<path d="M62 40 L82 60 M82 40 L62 60" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>';
    return '<svg class="ico" viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="M20 40 L36 40 L54 24 L54 76 L36 60 L20 60 Z" fill="currentColor"/>' + waves + '</svg>';
  }

  /* ---------- 声音（Web Audio 合成，失败静默） ---------- */
  function ensureAudio() {
    if (!state.audioOn) return null;
    try {
      if (!actx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        actx = new AC();
      }
      if (actx.state === 'suspended') actx.resume();
      return actx;
    } catch (e) {
      return null;
    }
  }

  function tone(freq, delay, dur, peak, type) {
    var ctx = ensureAudio();
    if (!ctx) return;
    try {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      var t0 = ctx.currentTime + delay;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak || 0.16, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch (e) { /* 静默降级 */ }
  }

  function playCorrect() {
    var notes = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < notes.length; i++) tone(notes[i], i * 0.09, 0.28, 0.15, 'sine');
  }

  function playWrong() {
    tone(311.13, 0, 0.26, 0.09, 'sine');
    tone(246.94, 0.07, 0.3, 0.07, 'sine');
  }

  /* ---------- 界面渲染 ---------- */
  function showScreen(name) {
    els.startScreen.hidden = name !== 'start';
    els.playScreen.hidden = name !== 'play';
    els.endScreen.hidden = name !== 'end';
  }

  function nextShape() {
    var s = L.SHAPES[state.shapeCursor % L.SHAPES.length];
    state.shapeCursor++;
    return s;
  }

  function charsMarkup(count, shape, mood) {
    var out = '';
    for (var i = 0; i < count; i++) {
      out += '<span class="char-item" data-shape="' + shape + '" style="--i:' + i + '">' +
        characterSvg(shape, mood) + '</span>';
    }
    return out;
  }

  function renderDots() {
    var total = TOTAL_QUESTIONS;
    var html = '';
    for (var i = 0; i < total; i++) {
      var done = state.answered[i] || i < state.index;
      var cls = 'dot' + (done ? ' done' : '');
      if (i === state.index && !state.answered[i]) cls += ' current';
      html += '<span class="' + cls + '"></span>';
    }
    els.dots.innerHTML = html;
  }

  function promptFor(q) {
    if (q.type === 'count') return '有几个？';
    if (q.type === 'compare') return '哪边多？';
    return '一共几个？';
  }

  function renderBoard(q, mood) {
    var html;
    if (q.type === 'count') {
      html = '<div class="group count-group">' + charsMarkup(q.n, nextShape(), mood) + '</div>';
    } else if (q.type === 'compare') {
      html = '<div class="compare">' +
        '<div class="group">' + charsMarkup(q.left, nextShape(), mood) + '</div>' +
        '<div class="divider"></div>' +
        '<div class="group">' + charsMarkup(q.right, nextShape(), mood) + '</div>' +
        '</div>';
    } else {
      html = '<div class="add">' +
        '<div class="group">' + charsMarkup(q.a, nextShape(), mood) + '</div>' +
        '<div class="op">+</div>' +
        '<div class="group add-later">' + charsMarkup(q.b, nextShape(), mood) + '</div>' +
        '</div>';
    }
    els.board.innerHTML = html;
  }

  function setBoardMood(mood) {
    var items = els.board.querySelectorAll('.char-item');
    for (var i = 0; i < items.length; i++) {
      items[i].innerHTML = characterSvg(items[i].getAttribute('data-shape'), mood);
    }
  }

  function renderChoices(q) {
    var html = '';
    if (q.type === 'compare') {
      html += '<button class="choice icon-choice" data-value="left" aria-label="左边多">' + arrowIcon('left') + '</button>';
      html += '<button class="choice icon-choice" data-value="same" aria-label="一样多">' + equalIcon() + '</button>';
      html += '<button class="choice icon-choice" data-value="right" aria-label="右边多">' + arrowIcon('right') + '</button>';
    } else {
      for (var i = 0; i < q.options.length; i++) {
        var n = q.options[i];
        html += '<button class="choice num-choice" data-value="' + n + '" aria-label="' + n + '">' +
          '<span class="digit">' + n + '</span></button>';
      }
    }
    els.choices.innerHTML = html;
    els.choices.classList.remove('show');
    void els.choices.offsetWidth;
    els.choices.classList.add('show');
  }

  function renderQuestion() {
    var q = state.session[state.index];
    state.locked = false;
    els.prompt.textContent = promptFor(q);
    els.choices.innerHTML = '';
    els.choices.classList.remove('show');
    renderDots();
    renderBoard(q, 'normal');

    clearTimeout(state.timer);
    if (q.type === 'add') {
      state.timer = setTimeout(function () {
        var later = els.board.querySelector('.add-later');
        if (later) later.classList.add('in');
        state.timer = setTimeout(function () {
          renderChoices(q);
        }, 520);
      }, 820);
    } else {
      renderChoices(q);
    }
  }

  function updateScore() {
    els.starNum.textContent = String(state.stars);
  }

  function start() {
    ensureAudio();
    state.session = L.makeSession();
    state.index = 0;
    state.stars = 0;
    state.answered = [];
    state.locked = false;
    state.shapeCursor = 0;
    clearTimeout(state.timer);
    updateScore();
    showScreen('play');
    renderQuestion();
  }

  function nextQuestion() {
    state.index++;
    if (state.index >= state.session.length) {
      endGame();
      return;
    }
    renderQuestion();
  }

  function burstStars(anchor) {
    if (!anchor) return;
    var rect = anchor.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    for (var i = 0; i < 8; i++) {
      (function (i) {
        var s = document.createElement('span');
        s.className = 'fx-star';
        var ang = (Math.PI * 2 * i) / 8;
        var dist = 70 + Math.random() * 36;
        s.style.left = cx + 'px';
        s.style.top = cy + 'px';
        s.style.setProperty('--tx', Math.cos(ang) * dist + 'px');
        s.style.setProperty('--ty', Math.sin(ang) * dist + 'px');
        s.innerHTML = starSvg('#ffc61a');
        els.fx.appendChild(s);
        setTimeout(function () {
          if (s.parentNode) s.parentNode.removeChild(s);
        }, 720);
      })(i);
    }
  }

  function showToast(text) {
    els.toast.textContent = text;
    els.toast.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      els.toast.classList.remove('show');
    }, 1300);
  }

  function onCorrect(btn) {
    state.locked = true;
    state.stars++;
    state.answered[state.index] = true;
    if (btn) btn.classList.add('correct');
    setBoardMood('happy');
    renderDots();
    updateScore();
    playCorrect();
    burstStars(btn);
    state.timer = setTimeout(nextQuestion, 1050);
  }

  function onWrong(btn) {
    if (btn) {
      btn.classList.add('wrong');
      setTimeout(function () { btn.classList.remove('wrong'); }, 480);
    }
    setBoardMood('doubt');
    playWrong();
    showToast('再试一次');
  }

  function handleChoice(value, btn) {
    var q = state.session[state.index];
    if (!q || state.locked) return;
    if (L.checkAnswer(q, value)) onCorrect(btn);
    else onWrong(btn);
  }

  function endGame() {
    showScreen('end');
    var html = '';
    for (var i = 0; i < TOTAL_QUESTIONS; i++) {
      html += starSvg(i < state.stars ? '#ffc61a' : '#e4e6ec');
    }
    els.endStars.innerHTML = html;
    els.endParade.innerHTML = paradeMarkup();
    playCorrect();
  }

  function paradeMarkup() {
    var html = '';
    for (var i = 0; i < L.SHAPES.length; i++) {
      html += '<span class="parade-item" style="--d:' + (i * 0.12) + 's">' +
        characterSvg(L.SHAPES[i], 'happy') + '</span>';
    }
    return html;
  }

  function toggleSound() {
    state.audioOn = !state.audioOn;
    updateSoundBtn();
    if (state.audioOn) tone(660, 0, 0.08, 0.06, 'triangle');
  }

  function updateSoundBtn() {
    els.soundBtn.innerHTML = speakerIcon(state.audioOn);
    els.soundBtn.classList.toggle('muted', !state.audioOn);
    els.soundBtn.setAttribute('aria-pressed', state.audioOn ? 'true' : 'false');
  }

  els.choices.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('button.choice') : null;
    if (!btn) return;
    var raw = btn.getAttribute('data-value');
    var q = state.session[state.index];
    var value = q && q.type === 'compare' ? raw : Number(raw);
    handleChoice(value, btn);
  });

  els.startBtn.addEventListener('click', start);
  els.againBtn.addEventListener('click', start);
  els.soundBtn.addEventListener('click', toggleSound);

  els.parade.innerHTML = paradeMarkup();
  els.scoreIco.innerHTML = starSvg('#ffc61a');
  updateSoundBtn();
  updateScore();
  renderDots();
  showScreen('start');
})();
