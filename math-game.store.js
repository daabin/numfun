/* 存档封装：包装 localStorage，损坏/不可用/配额失败时降级到内存，游戏不中断。
   浏览器暴露 window.MathGameStore，Node 下可 require 用于测试。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./math-game.logic.js'));
  else root.MathGameStore = factory(root.MathGameLogic);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (L) {
  'use strict';

  var DEFAULT_KEY = 'mathGame.v2';

  function create(storage, key) {
    key = key || DEFAULT_KEY;
    var mem = null;
    var useMemory = !storage;
    var degraded = false;

    function readRaw() {
      if (useMemory) return mem;
      try {
        return storage.getItem(key);
      } catch (e) {
        degraded = true;
        useMemory = true;
        return mem;
      }
    }

    function writeRaw(str) {
      if (useMemory) { mem = str; return true; }
      try {
        storage.setItem(key, str);
        return true;
      } catch (e) {
        degraded = true;
        useMemory = true;
        mem = str;
        return false;
      }
    }

    function clearRaw() {
      mem = null;
      if (useMemory) return;
      try { storage.removeItem(key); }
      catch (e) { degraded = true; useMemory = true; }
    }

    return {
      key: key,
      load: function () {
        var res = L.mergeSave(readRaw());
        if (res.degraded) degraded = true;
        return res;
      },
      save: function (save) {
        return writeRaw(L.serializeSave(save));
      },
      reset: function () {
        clearRaw();
        return L.defaultSave();
      },
      isDegraded: function () { return degraded; },
      isMemory: function () { return useMemory; }
    };
  }

  function safeLocalStorage() {
    try {
      if (typeof root.localStorage === 'undefined') return null;
      return root.localStorage;
    } catch (e) {
      return null;
    }
  }

  return { create: create, safeLocalStorage: safeLocalStorage, DEFAULT_KEY: DEFAULT_KEY };
});
