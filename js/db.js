/* 数据层：IndexedDB 封装（6 个 store） */
(function () {
  'use strict';

  var DB_NAME = 'novel-writer';
  var DB_VERSION = 1;
  var STORES = ['novels', 'chapters', 'outline', 'timeline', 'characters', 'settings'];

  var _db = null;

  function openDB() {
    if (_db) return Promise.resolve(_db);
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        STORES.forEach(function (name) {
          if (!db.objectStoreNames.contains(name)) {
            var store = db.createObjectStore(name, { keyPath: 'id' });
            // 带 novelId 的 store 建索引，方便按小说查询
            if (name !== 'novels' && name !== 'settings') {
              store.createIndex('novelId', 'novelId', { unique: false });
            }
          }
        });
      };
      req.onsuccess = function (e) { _db = e.target.result; resolve(_db); };
      req.onerror = function (e) { reject(e.target.error); };
    });
  }

  function tx(storeName, mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req;
        try {
          var store = db.transaction(storeName, mode).objectStore(storeName);
          req = fn(store);
        } catch (err) { reject(err); return; }
        if (req) {
          req.onsuccess = function () { resolve(req.result); };
          req.onerror = function () { reject(req.error); };
        } else {
          resolve();
        }
      });
    });
  }

  // 生成唯一 id
  function uid() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  var db = {
    open: openDB,
    uid: uid,
    get: function (storeName, id) {
      return tx(storeName, 'readonly', function (s) { return s.get(id); });
    },
    getAll: function (storeName) {
      return tx(storeName, 'readonly', function (s) { return s.getAll(); });
    },
    // 按小说 id 查询（仅限 chapters / outline / timeline / characters）
    getByNovel: function (storeName, novelId) {
      return tx(storeName, 'readonly', function (s) { return s.index('novelId').getAll(novelId); });
    },
    put: function (storeName, obj) {
      return tx(storeName, 'readwrite', function (s) { return s.put(obj); });
    },
    del: function (storeName, id) {
      return tx(storeName, 'readwrite', function (s) { return s.delete(id); });
    },
    clear: function (storeName) {
      return tx(storeName, 'readwrite', function (s) { return s.clear(); });
    }
  };

  // 自测：写入 → 读回 → 删除，验证数据库可用
  function selfTest() {
    var testId = 'self-test-' + uid();
    return openDB().then(function () {
      return db.put('settings', { id: testId, theme: 'light' });
    }).then(function () {
      return db.get('settings', testId);
    }).then(function (obj) {
      if (!obj || obj.theme !== 'light') throw new Error('读回的数据不一致');
      return db.del('settings', testId);
    }).then(function () {
      return '数据库正常：写入、读取、删除均成功 ✅';
    });
  }

  function bindSelfTest() {
    var btn = document.getElementById('dbSelfTest');
    var out = document.getElementById('dbSelfTestResult');
    if (!btn) return;
    btn.addEventListener('click', function () {
      out.textContent = '测试中…';
      selfTest().then(function (msg) {
        out.textContent = msg;
      }).catch(function (err) {
        out.textContent = '测试失败：' + (err && err.message ? err.message : err);
      });
    });
  }

  window.db = db;
  window.dbSelfTest = selfTest;
  bindSelfTest();
})();
