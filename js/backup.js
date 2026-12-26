/* 备份 / 恢复：全量数据导出为 JSON，可从文件导入恢复 */
(function () {
  'use strict';

  var STORES = ['novels', 'chapters', 'outline', 'timeline', 'characters', 'settings'];

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dateStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function exportAll() {
    return Promise.all(STORES.map(function (s) { return db.getAll(s); })).then(function (results) {
      var data = {};
      STORES.forEach(function (s, i) { data[s] = results[i]; });
      var payload = { app: 'novel-writer', version: 1, exportedAt: new Date().toISOString(), data: data };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '小说备份-' + dateStr() + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsText(file);
    });
  }

  function importAll(file) {
    return readFile(file).then(function (text) {
      var payload;
      try { payload = JSON.parse(text); } catch (e) { throw new Error('不是有效的备份文件'); }
      if (!payload || !payload.data) throw new Error('备份文件格式不正确');
      return Promise.all(STORES.map(function (s) { return db.clear(s); })).then(function () {
        return Promise.all(STORES.map(function (s) {
          var rows = payload.data[s] || [];
          return Promise.all(rows.map(function (row) { return db.put(s, row); }));
        }));
      });
    });
  }

  function bind() {
    var backupBtn = document.getElementById('backupBtn');
    var restoreBtn = document.getElementById('restoreBtn');
    var fileInput = document.getElementById('restoreFile');

    if (backupBtn) {
      backupBtn.addEventListener('click', function () {
        exportAll().then(function () { app.toast('备份文件已下载'); });
      });
    }

    if (restoreBtn && fileInput) {
      restoreBtn.addEventListener('click', function () {
        app.showModal({
          title: '从备份恢复',
          body: '恢复会用备份内容覆盖当前所有小说数据，当前数据将被清空。确定继续吗？',
          actions: [
            { label: '取消' },
            { label: '继续', primary: true, onClick: function () { fileInput.click(); } }
          ]
        });
      });
      fileInput.addEventListener('change', function () {
        var file = fileInput.files[0];
        if (!file) return;
        importAll(file).then(function () {
          app.toast('恢复成功');
          if (window.library) window.library.render();
          if (window.outline) window.outline.refresh();
          fileInput.value = '';
        }).catch(function (err) {
          app.toast('恢复失败：' + (err && err.message ? err.message : err));
          fileInput.value = '';
        });
      });
    }
  }

  window.backup = { exportAll: exportAll, importAll: importAll };
  bind();
})();
