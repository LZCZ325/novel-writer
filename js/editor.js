/* 写作编辑器：章节列表 + 正文编辑 + 自动保存 + 字数统计 */
(function () {
  'use strict';

  var currentNovelId = null;
  var currentNovel = null;
  var currentChapters = [];
  var currentChapter = null;
  var currentChapterId = null;
  var contentEl = null;
  var saveTimer = null;

  function el(id) { return document.getElementById(id); }

  function openNovel(novelId, chapterId) {
    currentNovelId = novelId;
    window.currentNovelId = novelId;
    if (window.floatPanel && window.floatPanel.refresh) window.floatPanel.refresh();
    db.get('novels', novelId).then(function (novel) {
      if (!novel) { app.toast('小说不存在'); return null; }
      currentNovel = novel;
      el('editorNovelTitle').textContent = novel.title;
      saveSetting('lastNovelId', novelId);
      return loadChapters(novelId);
    }).then(function () {
      var target = null;
      if (chapterId) {
        target = currentChapters.find(function (c) { return c.id === chapterId; });
      }
      if (!target && currentNovel && currentNovel.lastChapterId) {
        target = currentChapters.find(function (c) { return c.id === currentNovel.lastChapterId; });
      }
      target = target || currentChapters[0];
      if (target) openChapter(target.id);
      app.showPage('editor');
    });
  }

  function loadChapters(novelId) {
    return db.getByNovel('chapters', novelId).then(function (list) {
      list.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      currentChapters = list;
      if (!list.length) return addChapter(false);
      return null;
    });
  }

  function openChapter(id) {
    currentChapter = currentChapters.find(function (c) { return c.id === id; });
    if (!currentChapter) return;
    currentChapterId = id;
    el('currentChapterTitle').textContent = currentChapter.title;
    el('editorContent').value = currentChapter.content || '';
    updateWordCount();
    restoreScroll(id);
    renderChapterList();
    saveSetting('lastChapterId', id);
    if (currentNovelId) {
      db.get('novels', currentNovelId).then(function (n) {
        if (n) { n.lastChapterId = id; db.put('novels', n); }
      });
    }
  }

  function addChapter(openIt) {
    var order = currentChapters.length + 1;
    var chapter = {
      id: db.uid(), novelId: currentNovelId, order: order,
      title: '第' + order + '章', content: '', wordCount: 0, updatedAt: Date.now()
    };
    return db.put('chapters', chapter).then(function () {
      currentChapters.push(chapter);
      currentChapters.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      renderChapterList();
      if (openIt) { openChapter(chapter.id); closeDrawer(); }
      return chapter;
    });
  }

  // ---- 自动保存 ----

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveCurrent, 800);
  }

  function saveCurrent() {
    if (!currentChapter) return;
    var content = contentEl.value;
    currentChapter.content = content;
    currentChapter.wordCount = content.replace(/\s/g, '').length;
    currentChapter.updatedAt = Date.now();
    db.put('chapters', currentChapter);
    saveSetting('scrollTop', contentEl.scrollTop);
    if (currentNovelId) {
      db.get('novels', currentNovelId).then(function (n) {
        if (n) { n.updatedAt = Date.now(); n.lastChapterId = currentChapter.id; db.put('novels', n); }
      });
    }
  }

  function updateWordCount() {
    var val = contentEl ? contentEl.value : '';
    el('editorWordCount').textContent = val.replace(/\s/g, '').length + ' 字';
  }

  // 恢复上次滚动位置
  function restoreScroll(chapterId) {
    db.get('settings', 'app').then(function (s) {
      var top = (s && s.lastChapterId === chapterId && typeof s.scrollTop === 'number') ? s.scrollTop : 0;
      contentEl.scrollTop = top;
    });
  }

  // ---- 章节列表 & 抽屉 ----

  function renderChapterList() {
    var root = el('chapterList');
    root.innerHTML = '';
    currentChapters.forEach(function (c) {
      var item = document.createElement('div');
      item.className = 'chapter-item' + (c.id === currentChapterId ? ' active' : '');
      item.addEventListener('click', function () { openChapter(c.id); closeDrawer(); });

      var t = document.createElement('span');
      t.className = 'chapter-item-title';
      t.textContent = c.title;

      var m = document.createElement('span');
      m.className = 'chapter-item-meta';
      m.textContent = (c.wordCount || 0) + ' 字';

      item.appendChild(t);
      item.appendChild(m);
      item.appendChild(smallBtn('✏️', function (e) { e.stopPropagation(); renameChapter(c); }));
      item.appendChild(smallBtn('🗑️', function (e) { e.stopPropagation(); deleteChapter(c); }));
      root.appendChild(item);
    });
  }

  function smallBtn(icon, onClick) {
    var b = document.createElement('button');
    b.className = 'icon-btn small';
    b.textContent = icon;
    b.addEventListener('click', onClick);
    return b;
  }

  function openDrawer() {
    el('chapterDrawer').classList.add('open');
    el('chapterDrawerMask').classList.add('open');
    renderChapterList();
  }
  function closeDrawer() {
    el('chapterDrawer').classList.remove('open');
    el('chapterDrawerMask').classList.remove('open');
  }

  function renameChapter(c) {
    var input = document.createElement('input');
    input.className = 'input';
    input.value = c.title;
    app.showModal({
      title: '修改章节名',
      body: input,
      actions: [
        { label: '取消' },
        {
          label: '保存', primary: true, onClick: function () {
            var t = input.value.trim();
            if (!t) { app.toast('章节名不能为空'); return false; }
            c.title = t;
            db.put('chapters', c).then(function () {
              renderChapterList();
              if (c.id === currentChapterId) el('currentChapterTitle').textContent = t;
            });
          }
        }
      ]
    });
  }

  function deleteChapter(c) {
    app.showModal({
      title: '删除章节',
      body: '确定删除《' + c.title + '》吗？正文无法恢复。',
      actions: [
        { label: '取消' },
        {
          label: '删除', primary: true, onClick: function () {
            db.del('chapters', c.id).then(function () {
              var i = currentChapters.indexOf(c);
              if (i >= 0) currentChapters.splice(i, 1);
              if (currentChapterId === c.id) {
                var next = currentChapters[0];
                if (next) openChapter(next.id);
                else {
                  currentChapter = null; currentChapterId = null;
                  contentEl.value = ''; el('currentChapterTitle').textContent = ''; updateWordCount();
                }
              }
              renderChapterList();
            });
          }
        }
      ]
    });
  }

  // ---- 设置 ----

  function saveSetting(key, value) {
    return db.get('settings', 'app').then(function (s) {
      s = s || { id: 'app' };
      s[key] = value;
      return db.put('settings', s);
    });
  }

  // ---- 导出 ----

  function showExportMenu() {
    app.showModal({
      title: '导出 Word 文档',
      body: '选择要导出的内容：',
      actions: [
        { label: '整本', primary: true, onClick: function () { window.exporter.novel(currentNovelId); } },
        { label: '当前章节', onClick: function () { if (currentChapter) window.exporter.chapter(currentChapter.id); } },
        { label: '资料文档', onClick: function () { window.exporter.materials(currentNovelId); } },
        { label: '取消' }
      ]
    });
  }

  // ---- 初始化 ----

  function init() {
    contentEl = el('editorContent');
    contentEl.addEventListener('input', function () {
      updateWordCount();
      scheduleSave();
    });
    el('editorBack').addEventListener('click', function () {
      clearTimeout(saveTimer);
      saveCurrent();
      app.showPage('library');
      if (window.library) window.library.render();
    });
    el('chapterListBtn').addEventListener('click', openDrawer);
    el('chapterDrawerMask').addEventListener('click', closeDrawer);
    el('addChapterBtn').addEventListener('click', function () { addChapter(true); });
    var exportBtn = el('exportBtn');
    if (exportBtn) exportBtn.addEventListener('click', showExportMenu);
  }

  window.openNovel = openNovel;
  window.editor = { openNovel: openNovel, saveCurrent: saveCurrent };
  init();
})();
