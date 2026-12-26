/* 书架：小说列表、新建/改名/删除、筛选、继续写作入口 */
(function () {
  'use strict';

  var STATUS = ['连载中', '已完结', '暂停'];
  var COVER_COLORS = ['#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#6366f1'];
  var currentFilter = { status: '全部', keyword: '' };

  function el(id) { return document.getElementById(id); }

  // 打开小说（阶段 4 实现真正的写作编辑器，这里先占位）
  window.openNovel = function () {
    app.toast('正在打开…');
  };

  function render() {
    return db.getAll('novels').then(function (novels) {
      novels.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });

      var filtered = novels.filter(function (n) {
        if (currentFilter.status !== '全部' && n.status !== currentFilter.status) return false;
        if (currentFilter.keyword) {
          var kw = currentFilter.keyword.toLowerCase();
          var title = (n.title || '').toLowerCase();
          var tags = (n.tags || []).join(' ').toLowerCase();
          if (title.indexOf(kw) < 0 && tags.indexOf(kw) < 0) return false;
        }
        return true;
      });

      renderList(filtered);
      renderStatusSegmented();
      return renderContinueCard(novels);
    });
  }

  function renderList(novels) {
    var root = el('novelList');
    root.innerHTML = '';
    if (!novels.length) {
      var ph = document.createElement('div');
      ph.className = 'placeholder';
      ph.innerHTML = '<div class="placeholder-icon">📖</div><p>还没有小说</p><p class="placeholder-sub">点上方「＋ 新建」开始创作吧</p>';
      root.appendChild(ph);
      return;
    }
    novels.forEach(function (n) { root.appendChild(novelCard(n)); });
  }

  function novelCard(n) {
    var card = document.createElement('div');
    card.className = 'novel-card';
    card.addEventListener('click', function () { window.openNovel(n.id); });

    var cover = document.createElement('div');
    cover.className = 'novel-cover';
    cover.style.background = n.coverColor || '#0ea5e9';
    cover.textContent = (n.title || '?').slice(0, 1);

    var info = document.createElement('div');
    info.className = 'novel-info';
    var title = document.createElement('div');
    title.className = 'novel-title';
    title.textContent = n.title;
    info.appendChild(title);
    (n.tags || []).forEach(function (t) {
      var chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = t;
      info.appendChild(chip);
    });
    var meta = document.createElement('div');
    meta.className = 'novel-meta';
    meta.textContent = (n.status || '连载中') + ' · ' + fmtTime(n.updatedAt);
    info.appendChild(meta);

    var actions = document.createElement('div');
    actions.className = 'novel-actions';
    actions.appendChild(iconBtn('✏️', '改名', function (e) { e.stopPropagation(); renameNovel(n); }));
    actions.appendChild(iconBtn('🗑️', '删除', function (e) { e.stopPropagation(); deleteNovel(n); }));
    actions.appendChild(iconBtn('▶️', '打开', function (e) { e.stopPropagation(); window.openNovel(n.id); }));

    card.appendChild(cover);
    card.appendChild(info);
    card.appendChild(actions);
    return card;
  }

  function iconBtn(icon, label, onClick) {
    var b = document.createElement('button');
    b.className = 'icon-btn small';
    b.textContent = icon;
    b.title = label;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }

  function renderContinueCard(novels) {
    var wrap = el('continueCard');
    if (!wrap) return Promise.resolve();
    return db.get('settings', 'app').then(function (settings) {
      var lastId = settings && settings.lastNovelId;
      var novel = lastId && novels.find(function (n) { return n.id === lastId; });
      if (!novel) { wrap.hidden = true; return null; }
      wrap.hidden = false;
      return db.get('chapters', settings.lastChapterId).then(function (ch) {
        var label = '继续上次写作 ·《' + novel.title + '》';
        if (ch) label += ' · ' + ch.title;
        wrap.querySelector('.continue-title').textContent = label;
        wrap.onclick = function () { window.openNovel(novel.id); };
      });
    });
  }

  function renderStatusSegmented() {
    var seg = el('statusFilter');
    if (!seg) return;
    seg.innerHTML = '';
    ['全部'].concat(STATUS).forEach(function (s) {
      var b = document.createElement('button');
      b.textContent = s;
      b.className = s === currentFilter.status ? 'active' : '';
      b.addEventListener('click', function () {
        currentFilter.status = s;
        render();
      });
      seg.appendChild(b);
    });
  }

  function showSearchResults(show) {
    var results = el('searchResults');
    if (results) results.hidden = !show;
    var list = el('novelList');
    if (list) list.hidden = show;
    var status = el('statusFilter');
    if (status) status.hidden = show;
    var cont = el('continueCard');
    if (cont && show) cont.hidden = true;
  }

  // ---- 新建 / 改名 / 删除 ----

  function createNovel() {
    var body = document.createElement('div');

    var nameLabel = fieldLabel('书名');
    var nameInput = document.createElement('input');
    nameInput.className = 'input';
    nameInput.placeholder = '给小说起个名字';

    var tagLabel = fieldLabel('标签（可选，用空格或逗号分隔）');
    var tagInput = document.createElement('input');
    tagInput.className = 'input';
    tagInput.placeholder = '如：玄幻 长篇';

    var statusLabel = fieldLabel('状态');
    var statusSeg = document.createElement('div');
    statusSeg.className = 'segmented';
    var selectedStatus = '连载中';
    STATUS.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = s;
      b.className = s === selectedStatus ? 'active' : '';
      b.addEventListener('click', function () {
        selectedStatus = s;
        statusSeg.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      });
      statusSeg.appendChild(b);
    });

    body.appendChild(nameLabel);
    body.appendChild(nameInput);
    body.appendChild(tagLabel);
    body.appendChild(tagInput);
    body.appendChild(statusLabel);
    body.appendChild(statusSeg);

    app.showModal({
      title: '新建小说',
      body: body,
      actions: [
        { label: '取消' },
        {
          label: '创建', primary: true, onClick: function () {
            var title = nameInput.value.trim();
            if (!title) { app.toast('请输入书名'); return false; }
            var novel = {
              id: db.uid(),
              title: title,
              tags: parseTags(tagInput.value),
              status: selectedStatus,
              coverColor: COVER_COLORS[Math.floor(Math.random() * COVER_COLORS.length)],
              createdAt: Date.now(),
              updatedAt: Date.now(),
              lastChapterId: null
            };
            db.put('novels', novel).then(render);
          }
        }
      ]
    });
  }

  function renameNovel(n) {
    var input = document.createElement('input');
    input.className = 'input';
    input.value = n.title;
    app.showModal({
      title: '修改书名',
      body: input,
      actions: [
        { label: '取消' },
        {
          label: '保存', primary: true, onClick: function () {
            var t = input.value.trim();
            if (!t) { app.toast('书名不能为空'); return false; }
            n.title = t;
            n.updatedAt = Date.now();
            db.put('novels', n).then(render);
          }
        }
      ]
    });
  }

  function deleteNovel(n) {
    app.showModal({
      title: '删除小说',
      body: '确定删除《' + n.title + '》吗？它的章节、大纲、时间线、人物也会一并删除，无法恢复。',
      actions: [
        { label: '取消' },
        {
          label: '删除', primary: true, onClick: function () {
            cascadeDelete(n.id).then(render);
          }
        }
      ]
    });
  }

  function cascadeDelete(novelId) {
    var childStores = ['chapters', 'outline', 'timeline', 'characters'];
    return Promise.all(childStores.map(function (s) {
      return db.getByNovel(s, novelId).then(function (rows) {
        return Promise.all(rows.map(function (r) { return db.del(s, r.id); }));
      });
    })).then(function () {
      return db.del('novels', novelId);
    });
  }

  // ---- 工具 ----

  function fieldLabel(text) {
    var l = document.createElement('div');
    l.className = 'field-label';
    l.textContent = text;
    return l;
  }

  function parseTags(str) {
    return (str || '').split(/[\s,，、]+/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function fmtTime(ts) {
    if (!ts) return '从未';
    var diff = Date.now() - ts;
    if (diff < 60 * 1000) return '刚刚';
    if (diff < 60 * 60 * 1000) return Math.floor(diff / 60000) + ' 分钟前';
    if (diff < 24 * 60 * 60 * 1000) return Math.floor(diff / 3600000) + ' 小时前';
    if (diff < 7 * 24 * 60 * 60 * 1000) return Math.floor(diff / 86400000) + ' 天前';
    var d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function init() {
    var createBtn = el('createNovelBtn');
    if (createBtn) createBtn.addEventListener('click', createNovel);
    var search = el('librarySearch');
    if (search) search.addEventListener('input', function () {
      var kw = search.value.trim();
      if (kw) {
        window.search.run(kw).then(function (result) {
          if (result) { window.search.render(result); showSearchResults(true); }
        });
      } else {
        showSearchResults(false);
        render();
      }
    });
    render();
  }

  window.library = { render: render };
  init();
})();
