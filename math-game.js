/* 入口：装配存档、音频、界面并启动。经典 script 顺序加载，file:// 可运行。 */
(function () {
  'use strict';

  function start() {
    var store = window.MathGameStore.create(window.MathGameStore.safeLocalStorage());
    var audio = window.MathGameAudio.create();
    window.MathGameUI.boot({
      data: window.MathGameData,
      logic: window.MathGameLogic,
      store: store,
      audio: audio
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
