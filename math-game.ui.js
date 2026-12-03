/* 数学小游戏界面层：显式状态机、6 种玩法渲染与交互、地图/结算/图鉴/设置/家长角/每日挑战。
   仅动画 transform/opacity；切屏统一清理定时器与监听。浏览器暴露 window.MathGameUI。 */
(function (root) {
  'use strict';

  function boot(opts) {
    var data = opts.data;
    var L = opts.logic;
    var store = opts.store;
    var audio = opts.audio;

    var doc = root.document;
    var view = doc.getElementById('view');
    var topbar = doc.getElementById('topbar');
    var toastEl = doc.getElementById('toast');
    var fxEl = doc.getElementById('fx');

    var charMap = {};
    data.CHARACTERS.forEach(function (c) { charMap[c.id] = c; });
    var palMap = {};
    data.PALETTES.forEach(function (p) { palMap[p.id] = p; });

    var app = {
      save: store.load().save,
      cleanups: [],
      screen: 'home',
      lowfx: false,
      hidden: false,
      started: false,
      degradedNotified: false,
      debug: { lowfx: false }
    };

    var sess = null;
    var sortPicked = [];

    /* ---------- 基础工具 ---------- */
    function clearAll() {
      for (var i = 0; i < app.cleanups.length; i++) {
        try { app.cleanups[i](); } catch (e) { /* ignore */ }
      }
      app.cleanups = [];
    }
    function later(fn, ms) {
      var id = setTimeout(fn, ms);
      app.cleanups.push(function () { clearTimeout(id); });
      return id;
    }
    function every(fn, ms) {
      var id = setInterval(fn, ms);
      app.cleanups.push(function () { clearInterval(id); });
      return id;
    }
    function todayStr(d) {
      d = d || new Date();
      var m = d.getMonth() + 1;
      var day = d.getDate();
      return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
    }
    function saveNow() {
      var ok = store.save(app.save);
      if ((!ok || store.isDegraded()) && !app.degradedNotified) {
        app.degradedNotified = true;
        toast('存档不可用，本次进度仅保留在内存');
      }
    }
    function toast(text) {
      if (!text) return;
      toastEl.textContent = text;
      toastEl.classList.add('show');
      later(function () { toastEl.classList.remove('show'); }, 1600);
    }

    /* ---------- 角色渲染 ---------- */
    function charSvg(id, mood, cls) {
      var c = charMap[id];
      if (!c) return '';
      var shape = data.SHAPES[c.shape];
      var pal = palMap[c.palette];
      var body = shape.paths.map(function (d) {
        return '<path d="' + d + '" fill="' + pal.primary + '"/>';
      }).join('');
      var tex = c.texture === 'solid' ? '' : '<g opacity="0.85">' + shape.paths.map(function (d) {
        return '<path d="' + d + '" fill="url(#mg-' + c.texture + ')"/>';
      }).join('') + '</g>';
      return '<svg class="char' + (cls ? ' ' + cls : '') + '" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
        body + tex + faceSvg(shape.face, mood || 'normal') + '</svg>';
    }

    function faceSvg(f, mood) {
      var cx = f.x, cy = f.y, dx = 11, ink = '#20232a', white = '#ffffff';
      function eye(x, y, rx, ry) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + white + '"/>'; }
      function pupil(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + ink + '"/>'; }
      var out = '';
      if (mood === 'happy') {
        out += '<path d="M' + (cx - dx - 6) + ' ' + (cy + 3) + ' q6 -8 12 0" fill="none" stroke="' + ink + '" stroke-width="3.4" stroke-linecap="round"/>';
        out += '<path d="M' + (cx + dx - 6) + ' ' + (cy + 3) + ' q6 -8 12 0" fill="none" stroke="' + ink + '" stroke-width="3.4" stroke-linecap="round"/>';
        out += '<path d="M' + (cx - 9) + ' ' + (cy + 13) + ' q9 13 18 0 q-9 5 -18 0 Z" fill="' + ink + '"/>';
      } else if (mood === 'doubt') {
        out += eye(cx - dx, cy, 8, 9.5) + eye(cx + dx, cy, 8, 5.5);
        out += pupil(cx - dx - 1, cy - 1, 4) + pupil(cx + dx + 1, cy, 3.6);
        out += '<path d="M' + (cx - 16) + ' ' + (cy - 18) + ' q8 -6 16 -1" fill="none" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
        out += '<path d="M' + (cx - 5) + ' ' + (cy + 16) + ' q5 -3 10 0" fill="none" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
      } else if (mood === 'surprised') {
        out += eye(cx - dx, cy, 8.5, 10.5) + eye(cx + dx, cy, 8.5, 10.5);
        out += pupil(cx - dx, cy, 4.2) + pupil(cx + dx, cy, 4.2);
        out += '<ellipse cx="' + cx + '" cy="' + (cy + 17) + '" rx="6" ry="7" fill="' + ink + '"/>';
      } else if (mood === 'sleepy') {
        out += '<path d="M' + (cx - dx - 7) + ' ' + cy + ' q7 6 14 0" fill="none" stroke="' + ink + '" stroke-width="3.4" stroke-linecap="round"/>';
        out += '<path d="M' + (cx + dx - 7) + ' ' + cy + ' q7 6 14 0" fill="none" stroke="' + ink + '" stroke-width="3.4" stroke-linecap="round"/>';
        out += '<path d="M' + (cx - 4) + ' ' + (cy + 16) + ' q4 3 8 0" fill="none" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
      } else if (mood === 'wink') {
        out += eye(cx - dx, cy, 8.5, 10) + pupil(cx - dx, cy, 4);
        out += '<path d="M' + (cx + dx - 7) + ' ' + cy + ' q7 5 14 0" fill="none" stroke="' + ink + '" stroke-width="3.4" stroke-linecap="round"/>';
        out += '<path d="M' + (cx - 8) + ' ' + (cy + 14) + ' q8 8 16 0" fill="none" stroke="' + ink + '" stroke-width="3.4" stroke-linecap="round"/>';
      } else {
        out += eye(cx - dx, cy, 8.5, 10) + eye(cx + dx, cy, 8.5, 10);
        out += pupil(cx - dx, cy, 4) + pupil(cx + dx, cy, 4);
        out += '<path d="M' + (cx - 7) + ' ' + (cy + 15) + ' q7 7 14 0" fill="none" stroke="' + ink + '" stroke-width="3.2" stroke-linecap="round"/>';
      }
      return out;
    }

    function starSvg(filled, cls) {
      var pts = [];
      for (var i = 0; i < 10; i++) {
        var rr = i % 2 ? 20 : 46;
        var a = (Math.PI * 2 * i) / 10 - Math.PI / 2;
        pts.push((50 + Math.cos(a) * rr).toFixed(1) + ' ' + (52 + Math.sin(a) * rr).toFixed(1));
      }
      return '<svg class="star-svg' + (cls ? ' ' + cls : '') + '" viewBox="0 0 100 100" aria-hidden="true"><polygon points="' +
        pts.join(' ') + '" fill="' + (filled ? '#ffc61a' : '#dfe3ec') + '"/></svg>';
    }
    function arrowIcon(dir) {
      var d = dir === 'left' ? 'M64 18 L28 50 L64 82 Z' : 'M36 18 L72 50 L36 82 Z';
      return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="' + d + '" fill="currentColor"/></svg>';
    }
    function equalIcon() {
      return '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="24" y="34" width="52" height="12" rx="6" fill="currentColor"/><rect x="24" y="54" width="52" height="12" rx="6" fill="currentColor"/></svg>';
    }
    function gearIcon() {
      return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 30 a20 20 0 1 0 0 40 a20 20 0 1 0 0 -40 Z M50 40 a10 10 0 1 1 0 20 a10 10 0 1 1 0 -20 Z" fill="currentColor"/></svg>';
    }

    function charSlots(count, id, extraCls) {
      var out = '';
      for (var i = 0; i < count; i++) {
        out += '<span class="char-slot' + (extraCls ? ' ' + extraCls : '') + '" data-cid="' + id + '" style="--i:' + i + '">' + charSvg(id, 'normal') + '</span>';
      }
      return out;
    }

    function setBoardMood(mood) {
      var slots = view.querySelectorAll('.char-slot[data-cid]');
      for (var i = 0; i < slots.length; i++) {
        var id = slots[i].getAttribute('data-cid');
        var old = slots[i].querySelector('.char');
        var extra = old ? (old.getAttribute('class') || '') : '';
        extra = extra.replace(/(^|\s)char(\s|$)/, ' ').trim();
        slots[i].innerHTML = charSvg(id, mood, extra);
      }
    }

    /* ---------- 顶栏 ---------- */
    function starsTotal() {
      var t = 0;
      var bs = app.save.levels.bestStars;
      for (var k in bs) if (Object.prototype.hasOwnProperty.call(bs, k)) t += bs[k] || 0;
      return t;
    }
    function topbarHtml(title, backAct) {
      return '<button class="icon-btn" data-act="' + backAct + '" aria-label="返回">‹</button>' +
        '<span class="tb-title">' + title + '</span>' +
        '<span class="tb-stars" aria-label="累计星星">' + starSvg(true, 'mini') + '<b>' + starsTotal() + '</b></span>';
    }

    /* ---------- 状态机 ---------- */
    function go(name, opts2) {
      clearAll();
      app.screen = name;
      view.className = 'stage screen-' + name + (app.lowfx ? ' lowfx' : '');
      if (name === 'home') renderHome();
      else if (name === 'map') renderMap();
      else if (name === 'play') renderPlay(opts2);
      else if (name === 'result') renderResult(opts2);
      else if (name === 'gallery') renderGallery();
      else if (name === 'settings') renderSettings();
      else if (name === 'parent') renderParent();
      blinkLoop();
    }

    function blinkLoop() {
      if (app.save.settings.motion === 'reduced') return;
      every(function () {
        var el = view.querySelector('.char-slot .char, .parade .char');
        if (!el) return;
        el.classList.add('blink');
        setTimeout(function () { el.classList.remove('blink'); }, 160);
      }, 3200);
    }

    /* ---------- 首页 ---------- */
    function renderHome() {
      topbar.innerHTML = '';
      var paradeIds = data.CHARACTER_IDS.slice(0, 5);
      var parade = paradeIds.map(function (id, i) {
        return '<span class="parade-item" style="--d:' + (i * 0.12) + 's">' + charSvg(id, 'happy') + '</span>';
      }).join('');
      view.innerHTML =
        '<div class="home">' +
        '<h1 class="logo">' + data.COPY.title + '</h1>' +
        '<div class="parade">' + parade + '</div>' +
        '<button class="big-btn" data-act="map">' + data.COPY.start + '</button>' +
        '<div class="menu">' +
        '<button class="menu-btn" data-act="daily">' + data.COPY.daily + '</button>' +
        '<button class="menu-btn" data-act="gallery">' + data.COPY.gallery + '<span class="pill">' + seenCount() + '/' + data.GALLERY_TOTAL + '</span></button>' +
        '<button class="menu-btn" data-act="settings">' + data.COPY.settings + '</button>' +
        '</div>' +
        '<div class="hint">' + data.COPY.localOnly + '</div>' +
        '</div>';
      bindActions(view);
    }

    function seenCount() {
      var n = 0;
      for (var k in app.save.gallery.seen) if (app.save.gallery.seen[k]) n++;
      return n;
    }

    /* ---------- 世界地图 ---------- */
    function renderMap() {
      topbar.innerHTML = topbarHtml('选择关卡', 'home');
      var html = '<div class="map">';
      data.WORLDS.forEach(function (w) {
        html += '<section class="world world-' + w.theme + '"><h2>' + w.name + '</h2><div class="levels">';
        w.levels.forEach(function (lv) {
          var unlocked = !!app.save.levels.unlocked[lv.id];
          var best = app.save.levels.bestStars[lv.id] || 0;
          var stars = '';
          for (var i = 0; i < 3; i++) stars += starSvg(i < best, 'tiny');
          html += '<button class="level-btn' + (unlocked ? '' : ' locked') + '" ' +
            (unlocked ? 'data-act="level" data-level="' + lv.id + '"' : 'disabled aria-disabled="true"') + '>' +
            '<span class="lv-no">' + lv.no + '</span>' +
            (unlocked ? '<span class="lv-stars">' + stars + '</span>' : '<span class="lv-lock" aria-hidden="true">🔒</span>') +
            '</button>';
        });
        html += '</div></section>';
      });
      html += '</div>';
      view.innerHTML = html;
      bindActions(view);
      topbar.querySelectorAll('[data-act]').forEach(bindOne);
    }

    /* ---------- 开始一局 ---------- */
    function startLevel(levelId) {
      var level = null;
      for (var i = 0; i < data.LEVEL_LIST.length; i++) if (data.LEVEL_LIST[i].id === levelId) level = data.LEVEL_LIST[i];
      if (!level) return;
      var rng = L.mulberry32((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
      var plan = L.planDeck(rng, L.DEFAULT_TOTAL, 4);
      var partners = L.pickN(rng, data.CHARACTER_IDS, 4 + Math.floor(rng() * 3));
      sess = {
        mode: 'level', level: level, worldMax: level.maxNumber,
        plan: plan, rng: rng, partners: partners,
        index: 0, total: L.DEFAULT_TOTAL,
        correctFirst: 0, wrongThisQ: false, firstAttempted: false,
        difficulty: { level: 1, streak: 0 },
        lastNumericAnswer: null, current: null, curIdx: -1,
        startedAt: Date.now(), locked: false
      };
      maybeTutorial(level.id, function () { go('play'); });
    }

    function startDaily() {
      var date = todayStr();
      if (app.save.daily.date === date && app.save.daily.done) {
        toast('今天的挑战已完成，明天再来');
      }
      var seed = L.dailySeed(date);
      var deck = L.generateDeck({
        seed: seed, count: L.DAILY_TOTAL, minTypes: 5, worldMax: 10,
        characters: data.CHARACTER_IDS, startLevel: 2
      });
      sess = {
        mode: 'daily', date: date, questions: deck.questions, partners: deck.partners,
        index: 0, total: L.DAILY_TOTAL,
        correctFirst: 0, wrongThisQ: false, firstAttempted: false,
        difficulty: { level: 2, streak: 0 },
        lastNumericAnswer: null, current: null, curIdx: -1,
        startedAt: Date.now(), locked: false
      };
      go('play');
    }

    function maybeTutorial(levelId, done) {
      if (app.save.tutorialSeen[levelId]) { done(); return; }
      app.save.tutorialSeen[levelId] = true;
      saveNow();
      var overlay = doc.createElement('div');
      overlay.className = 'tutorial';
      overlay.setAttribute('role', 'dialog');
      overlay.innerHTML =
        '<div class="tut-box">' +
        '<div class="tut-art">' + charSvg(data.CHARACTER_IDS[0], 'happy') + '</div>' +
        '<p>' + data.COPY.prompts.count + '</p>' +
        '<p class="tut-sub">点一点正确答案吧</p>' +
        '<button class="big-btn small" data-tut="ok">' + data.COPY.tutorialNext + '</button>' +
        '</div>';
      doc.body.appendChild(overlay);
      overlay.querySelector('[data-tut]').addEventListener('click', function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        done();
      });
      app.cleanups.push(function () { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); });
    }

    /* ---------- 游戏页 ---------- */
    function promptFor(q) {
      var P = data.COPY.prompts;
      if (q.type === 'pattern') return q.blankIndex === q.sequence.length - 1 ? P.patternEnd : P.patternMid;
      return P[q.type] || '';
    }
    function ensureQuestion() {
      if (sess.curIdx === sess.index && sess.current) return sess.current;
      sortPicked = [];
      var q;
      if (sess.mode === 'daily') {
        q = sess.questions[sess.index];
      } else {
        q = L.makeDeckQuestion(sess.plan, sess.index, {
          rng: sess.rng, worldMax: sess.worldMax, level: sess.difficulty.level,
          characters: sess.partners, avoidAnswer: sess.lastNumericAnswer
        });
      }
      sess.current = q;
      sess.curIdx = sess.index;
      sess.wrongThisQ = false;
      sess.firstAttempted = false;
      sess.locked = false;
      markSeen(q);
      return q;
    }

    function markSeen(q) {
      var ids = questionChars(q);
      for (var i = 0; i < ids.length; i++) app.save.gallery.seen[ids[i]] = true;
    }
    function questionChars(q) {
      var out = [];
      function add(id) { if (id && out.indexOf(id) === -1) out.push(id); }
      if (q.type === 'count' || q.type === 'add' || q.type === 'subtract') add(q.characterId);
      else if (q.type === 'compare') { add(q.left.characterId); add(q.right.characterId); }
      else if (q.type === 'pattern') { q.sequence.forEach(add); add(q.answer); }
      else if (q.type === 'sort') { q.cards.forEach(function (c) { add(c.characterId); }); }
      return out;
    }
    function markCorrectChars(q) {
      var ids = questionChars(q);
      for (var i = 0; i < ids.length; i++) {
        app.save.gallery.correct[ids[i]] = (app.save.gallery.correct[ids[i]] || 0) + 1;
      }
    }

    function renderPlay() {
      var q = ensureQuestion();
      topbar.innerHTML = '';
      var dots = '';
      for (var i = 0; i < sess.total; i++) {
        dots += '<span class="dot' + (i < sess.index ? ' done' : i === sess.index ? ' current' : '') + '"></span>';
      }
      view.innerHTML =
        '<div class="play">' +
        '<div class="play-hud">' +
        '<button class="icon-btn" data-act="quit" aria-label="返回地图">‹</button>' +
        '<div class="dots" aria-hidden="true">' + dots + '</div>' +
        '<span class="tb-stars">' + starSvg(true, 'mini') + '<b>' + starsTotal() + '</b></span>' +
        '</div>' +
        '<p class="prompt" id="prompt" aria-live="polite">' + promptFor(q) + '</p>' +
        '<div class="board" id="board"></div>' +
        '<div class="choices" id="choices" aria-live="polite"></div>' +
        '</div>';
      renderBoard(q);
      renderChoices(q);
      bindActions(view);
    }

    function renderBoard(q) {
      var board = doc.getElementById('board');
      var html = '';
      if (q.type === 'count') {
        html = '<div class="group count-group">' + charSlots(q.n, q.characterId) + '</div>';
      } else if (q.type === 'compare') {
        html = '<div class="compare">' +
          '<div class="group">' + charSlots(q.left.count, q.left.characterId) + '</div>' +
          '<div class="divider"></div>' +
          '<div class="group">' + charSlots(q.right.count, q.right.characterId) + '</div></div>';
      } else if (q.type === 'add') {
        html = '<div class="add">' +
          '<div class="group">' + charSlots(q.a, q.characterId) + '</div>' +
          '<div class="op" aria-hidden="true">+</div>' +
          '<div class="group add-later">' + charSlots(q.b, q.characterId) + '</div></div>';
      } else if (q.type === 'subtract') {
        html = '<div class="group subtract-group">' + charSlots(q.n, q.characterId) + '</div>';
        board.innerHTML = html;
        var slots = board.querySelectorAll('.char-slot');
        for (var i = 0; i < q.m && i < slots.length; i++) {
          var idx = slots.length - 1 - i;
          slots[idx].classList.add('leaving');
        }
        return;
      } else if (q.type === 'pattern') {
        html = '<div class="pattern">';
        for (var p = 0; p < q.sequence.length; p++) {
          if (p === q.blankIndex) html += '<span class="char-slot blank" aria-hidden="true">?</span>';
          else html += '<span class="char-slot" data-cid="' + q.sequence[p] + '">' + charSvg(q.sequence[p], 'normal') + '</span>';
        }
        html += '</div>';
      } else if (q.type === 'sort') {
        html = '<div class="sort-cards">';
        for (var c = 0; c < q.cards.length; c++) {
          var card = q.cards[c];
          html += '<button class="sort-card" data-card="' + card.id + '" aria-label="卡片 ' + (c + 1) + '">' +
            '<span class="badge" aria-hidden="true"></span>' +
            '<span class="card-chars">' + charSlots(card.count, card.characterId) + '</span></button>';
        }
        html += '</div>';
      }
      board.innerHTML = html;
    }

    function renderChoices(q) {
      var choices = doc.getElementById('choices');
      var html = '';
      if (q.type === 'compare') {
        html += '<button class="choice icon-choice" data-val="left" aria-label="左边多">' + arrowIcon('left') + '</button>';
        html += '<button class="choice icon-choice" data-val="same" aria-label="一样多">' + equalIcon() + '</button>';
        html += '<button class="choice icon-choice" data-val="right" aria-label="右边多">' + arrowIcon('right') + '</button>';
      } else if (q.type === 'pattern') {
        for (var i = 0; i < q.options.length; i++) {
          html += '<button class="choice pick" data-val="' + q.options[i] + '" aria-label="角色">' + charSvg(q.options[i], 'normal') + '</button>';
        }
      } else if (q.type === 'sort') {
        html = '';
      } else {
        for (var j = 0; j < q.options.length; j++) {
          html += '<button class="choice num" data-val="' + q.options[j] + '" aria-label="' + q.options[j] + '"><span>' + q.options[j] + '</span></button>';
        }
      }
      choices.innerHTML = html;

      if (q.type === 'add') {
        choices.classList.add('hidden');
        later(function () {
          var later2 = view.querySelector('.add-later');
          if (later2) later2.classList.add('in');
          later(function () { choices.classList.remove('hidden'); revealChoices(); }, 480);
        }, 520);
      } else {
        revealChoices();
      }
      bindChoiceEvents(q);
    }

    function revealChoices() {
      var choices = doc.getElementById('choices');
      if (choices) choices.classList.add('show');
    }

    function bindChoiceEvents(q) {
      var choices = doc.getElementById('choices');
      choices.addEventListener('click', function (ev) {
        var btn = ev.target.closest ? ev.target.closest('button[data-val]') : null;
        if (!btn || sess.locked) return;
        var raw = btn.getAttribute('data-val');
        var value = (q.type === 'compare' || q.type === 'pattern') ? raw : Number(raw);
        answer(q, value, btn);
      });
      var sortCards = view.querySelectorAll('.sort-card');
      if (sortCards.length) {
        for (var i = 0; i < sortCards.length; i++) {
          sortCards[i].addEventListener('click', function (ev) {
            var btn = ev.currentTarget;
            if (sess.locked) return;
            sortTap(q, Number(btn.getAttribute('data-card')), btn);
          });
        }
      }
    }

    function sortTap(q, cardId, btn) {
      if (btn.classList.contains('locked')) return;
      var expected = q.answer;
      var pos = sortPicked.length;
      if (expected[pos] === cardId) {
        sortPicked.push(cardId);
        btn.classList.add('locked');
        var badge = btn.querySelector('.badge');
        if (badge) badge.textContent = String(pos + 1);
        audio.play('correct' + ((pos % 3) + 1));
        if (sortPicked.length === q.answer.length) resolveCorrect(q, btn);
      } else {
        wrongAttempt(q, btn);
      }
    }

    function answer(q, value, btn) {
      if (L.checkAnswer(q, value)) resolveCorrect(q, btn);
      else wrongAttempt(q, btn);
    }

    function wrongAttempt(q, btn) {
      sess.wrongThisQ = true;
      if (!sess.firstAttempted) {
        sess.firstAttempted = true;
        sess.difficulty = L.updateDifficulty(sess.difficulty, false);
      }
      audio.play('wrong');
      if (btn) {
        btn.classList.add('shake');
        later(function () { btn.classList.remove('shake'); }, 460);
      }
      setBoardMood('doubt');
      toast(data.COPY.encourage[Math.floor(Math.random() * data.COPY.encourage.length)]);
    }

    function resolveCorrect(q, btn) {
      sess.locked = true;
      if (!sess.wrongThisQ) sess.correctFirst++;
      if (!sess.firstAttempted) {
        sess.firstAttempted = true;
        sess.difficulty = L.updateDifficulty(sess.difficulty, true);
      }
      if (btn) btn.classList.add('correct');
      if (L.isNumeric(q.type)) sess.lastNumericAnswer = q.answer;
      markCorrectChars(q);
      saveNow();
      setBoardMood('happy');
      audio.play('correct' + (1 + Math.floor(Math.random() * 3)));
      burst(btn || view.querySelector('.board'));
      updateDotsDone();
      later(nextQuestion, 950);
    }

    function updateDotsDone() {
      var dots = view.querySelectorAll('.dots .dot');
      if (dots[sess.index]) dots[sess.index].classList.add('done');
    }

    function nextQuestion() {
      sess.index++;
      sortPicked = [];
      if (sess.index >= sess.total) { finish(); return; }
      renderPlay();
    }

    function finish() {
      var stars = L.starsForAccuracy(sess.correctFirst, sess.total);
      var elapsed = Date.now() - sess.startedAt;
      if (sess.mode === 'level') {
        var id = sess.level.id;
        var prev = app.save.levels.bestStars[id] || 0;
        app.save.levels.bestStars[id] = Math.max(prev, stars);
        var idx = -1;
        for (var i = 0; i < data.LEVEL_LIST.length; i++) if (data.LEVEL_LIST[i].id === id) idx = i;
        if (idx >= 0 && data.LEVEL_LIST[idx + 1]) app.save.levels.unlocked[data.LEVEL_LIST[idx + 1].id] = true;
        recordStats(elapsed, sess.total, sess.correctFirst);
        saveNow();
        audio.play('fanfare');
        go('result', { stars: stars, total: sess.total, correct: sess.correctFirst, mode: 'level', levelId: id });
      } else {
        var prevDaily = (app.save.daily && app.save.daily.date === sess.date) ? (app.save.daily.stars || 0) : 0;
        app.save.daily = { date: sess.date, done: true, stars: Math.max(prevDaily, stars) };
        recordStats(elapsed, sess.total, sess.correctFirst);
        saveNow();
        audio.play('fanfare');
        go('result', { stars: stars, total: sess.total, correct: sess.correctFirst, mode: 'daily' });
      }
    }

    function recordStats(ms, questions, correct) {
      var days = app.save.stats.days;
      var key = todayStr();
      var d = days[key] || { ms: 0, questions: 0, correct: 0 };
      d.ms += ms; d.questions += questions; d.correct += correct;
      days[key] = d;
      var keys = Object.keys(days).sort();
      while (keys.length > 14) { delete days[keys.shift()]; }
    }

    /* ---------- 结算页 ---------- */
    function renderResult(o) {
      topbar.innerHTML = '';
      var starsHtml = '';
      for (var i = 0; i < 3; i++) starsHtml += starSvg(i < o.stars, 'big');
      var parade = data.CHARACTER_IDS.slice(0, 6).map(function (id, i) {
        return '<span class="parade-item" style="--d:' + (i * 0.1) + 's">' + charSvg(id, 'happy') + '</span>';
      }).join('');
      view.innerHTML =
        '<div class="result">' +
        '<h2>' + data.COPY.win + '</h2>' +
        '<div class="result-stars">' + starsHtml + '</div>' +
        '<p class="result-sub">答对 ' + o.correct + '/' + o.total + ' · 累计 ' + starsTotal() + ' ' + data.COPY.stars + '</p>' +
        '<div class="parade end-parade">' + parade + '</div>' +
        '<div class="result-actions">' +
        '<button class="big-btn small" data-act="' + (o.mode === 'daily' ? 'home' : 'again') + '"' +
        (o.mode === 'daily' ? '' : ' data-level="' + o.levelId + '"') + '>' + (o.mode === 'daily' ? '回首页' : data.COPY.again) + '</button>' +
        '<button class="ghost-btn" data-act="' + (o.mode === 'daily' ? 'home' : 'map') + '">' + (o.mode === 'daily' ? '回首页' : data.COPY.toMap) + '</button>' +
        '</div></div>';
      audio.play('confetti');
      audio.startMusic('celebrate');
      bindActions(view);
    }

    /* ---------- 图鉴 ---------- */
    function renderGallery() {
      topbar.innerHTML = topbarHtml(data.COPY.gallery, 'home');
      var html = '<div class="gallery"><p class="progress">收集 ' + seenCount() + '/' + data.GALLERY_TOTAL + '</p><div class="cards">';
      data.CHARACTERS.forEach(function (c) {
        var seen = !!app.save.gallery.seen[c.id];
        var fam = (app.save.gallery.correct[c.id] || 0) >= 3;
        html += '<button class="gcard' + (seen ? ' seen' : ' unseen') + '" data-char="' + c.id + '" aria-label="' + (seen ? c.name : '未遇见') + '">' +
          (fam ? '<span class="crown" aria-hidden="true">👑</span>' : '') +
          '<span class="gchar">' + charSvg(c.id, 'normal') + '</span>' +
          '<span class="gname">' + (seen ? c.name : '？？') + '</span></button>';
      });
      html += '</div></div>';
      view.innerHTML = html;
      topbar.querySelectorAll('[data-act]').forEach(bindOne);
      view.querySelectorAll('.gcard').forEach(function (card) {
        card.addEventListener('click', function () {
          var id = card.getAttribute('data-char');
          var el = card.querySelector('.char');
          if (el) { el.classList.add('bounce'); setTimeout(function () { el.classList.remove('bounce'); }, 500); }
          audio.play('click');
          toast(charMap[id].name);
        });
      });
    }

    /* ---------- 设置 ---------- */
    function renderSettings() {
      topbar.innerHTML = topbarHtml(data.COPY.settings, 'home');
      var s = app.save.settings;
      var reduced = s.motion === 'reduced';
      view.innerHTML =
        '<div class="settings">' +
        toggleRow('sfx', data.COPY.sfx, s.sfx) +
        toggleRow('music', data.COPY.music, s.music) +
        '<div class="row"><span>' + data.COPY.motion + '</span>' +
        '<button class="seg" data-act="motion" aria-pressed="' + (!reduced) + '">' + (reduced ? data.COPY.motionReduced : data.COPY.motionStandard) + '</button></div>' +
        '<button class="menu-btn" data-act="parent">' + data.COPY.parent + '</button>' +
        '<button class="ghost-btn danger" data-act="reset">' + data.COPY.reset + '</button>' +
        '</div>';
      topbar.querySelectorAll('[data-act]').forEach(bindOne);
      view.querySelectorAll('[data-act]').forEach(bindOne);
      // 开关绑定
      view.querySelectorAll('[data-toggle]').forEach(function (row) {
        row.addEventListener('click', function () {
          var k = row.getAttribute('data-toggle');
          app.save.settings[k] = !app.save.settings[k];
          applySettings();
          saveNow();
          renderSettings();
          audio.play('mute');
        });
      });
    }

    function toggleRow(key, label, on) {
      return '<div class="row toggle" data-toggle="' + key + '" role="switch" aria-checked="' + on + '" tabindex="0">' +
        '<span>' + label + '</span><span class="switch' + (on ? ' on' : '') + '"></span></div>';
    }

    function applySettings() {
      var s = app.save.settings;
      audio.setSfx(s.sfx);
      audio.setMusic(s.music);
      audio.setMuted(!s.sfx && !s.music);
      var reduced = s.motion === 'reduced';
      doc.body.classList.toggle('reduce-motion', reduced);
      if (!reduced) app.lowfx = false;
    }

    function resetProgress() {
      if (!this._confirm) {
        this._confirm = true;
        this.textContent = data.COPY.resetConfirm;
        this.classList.add('danger');
        return;
      }
      app.save = store.reset();
      saveNow();
      applySettings();
      toast('进度已重置');
      go('home');
    }

    /* ---------- 家长角 ---------- */
    function renderParent() {
      topbar.innerHTML = topbarHtml(data.COPY.parent, 'settings');
      var today = app.save.stats.days[todayStr()] || { ms: 0, questions: 0, correct: 0 };
      var acc = today.questions ? Math.round((today.correct / today.questions) * 100) : 0;
      var mins = Math.round(today.ms / 60000);
      var bars = '';
      for (var i = 6; i >= 0; i--) {
        var d = new Date();
        d.setDate(d.getDate() - i);
        var k = todayStr(d);
        var rec = app.save.stats.days[k];
        var qn = rec ? rec.questions : 0;
        var h = Math.min(100, qn * 8);
        bars += '<div class="bar-col"><div class="bar" style="height:' + h + '%"></div><span class="bar-lbl">' + (d.getMonth() + 1) + '/' + d.getDate() + '</span></div>';
      }
      view.innerHTML =
        '<div class="parent">' +
        '<div class="pcard"><div class="pnum">' + mins + '</div><div class="plabel">今日分钟</div></div>' +
        '<div class="pcard"><div class="pnum">' + today.questions + '</div><div class="plabel">今日题数</div></div>' +
        '<div class="pcard"><div class="pnum">' + acc + '%</div><div class="plabel">首答正确率</div></div>' +
        '<div class="trend"><h3>最近 7 天</h3><div class="bars">' + bars + '</div></div>' +
        '<p class="hint">' + data.COPY.localOnly + '</p>' +
        '</div>';
      topbar.querySelectorAll('[data-act]').forEach(bindOne);
    }

    /* ---------- 动作绑定 ---------- */
    function bindActions(container) {
      container.querySelectorAll('[data-act]').forEach(bindOne);
    }
    function bindOne(btn) {
      btn.addEventListener('click', function () {
        var act = btn.getAttribute('data-act');
        onAction(act, btn);
      });
    }
    function onAction(act, btn) {
      audio.play('click');
      switch (act) {
        case 'home': go('home'); break;
        case 'map': go('map'); break;
        case 'daily': startDaily(); break;
        case 'gallery': go('gallery'); break;
        case 'settings': go('settings'); break;
        case 'parent': go('parent'); break;
        case 'level': startLevel(btn.getAttribute('data-level')); break;
        case 'quit': go('map'); break;
        case 'again': startLevel(btn.getAttribute('data-level')); break;
        case 'motion':
          app.save.settings.motion = app.save.settings.motion === 'reduced' ? 'standard' : 'reduced';
          applySettings(); saveNow(); renderSettings();
          break;
        case 'reset': resetProgress.call(btn); break;
        default: break;
      }
    }

    /* ---------- 特效 ---------- */
    function burst(anchor) {
      if (!anchor) return;
      var rect = anchor.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      var count = app.lowfx ? 6 : 12;
      if (count > 30) count = 30;
      for (var i = 0; i < count; i++) {
        (function (i) {
          var s = doc.createElement('span');
          s.className = 'fx-star';
          var ang = (Math.PI * 2 * i) / count;
          var dist = 64 + Math.random() * 48;
          s.style.left = cx + 'px';
          s.style.top = cy + 'px';
          s.style.setProperty('--tx', Math.cos(ang) * dist + 'px');
          s.style.setProperty('--ty', Math.sin(ang) * dist + 'px');
          s.innerHTML = starSvg(true);
          fxEl.appendChild(s);
          setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 760);
        })(i);
      }
      audio.play('star');
    }

    /* ---------- 帧率降级 ---------- */
    function startFpsWatch() {
      if (!root.requestAnimationFrame) return;
      var frames = 0;
      var last = performance.now();
      function tick(now) {
        frames++;
        if (now - last >= 1000) {
          var fps = (frames * 1000) / (now - last);
          if (fps < 45 && app.screen === 'play') { app.lowfx = true; app.debug.lowfx = true; }
          frames = 0;
          last = now;
        }
        root.requestAnimationFrame(tick);
      }
      root.requestAnimationFrame(tick);
    }

    /* ---------- 首次手势与可见性 ---------- */
    function onFirstGesture() {
      if (app.started) return;
      app.started = true;
      audio.unlock();
      if (app.save.settings.music) audio.startMusic('calm');
      doc.removeEventListener('pointerdown', onFirstGesture);
      doc.removeEventListener('keydown', onFirstGesture);
    }
    doc.addEventListener('pointerdown', onFirstGesture);
    doc.addEventListener('keydown', onFirstGesture);
    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) { app.hidden = true; audio.pause(); }
      else { app.hidden = false; audio.resume(); }
    });

    applySettings();
    startFpsWatch();
    go('home');

    return { go: go, app: app };
  }

  root.MathGameUI = { boot: boot };
})(typeof globalThis !== 'undefined' ? globalThis : this);
