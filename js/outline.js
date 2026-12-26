/* 树形大纲（章节思维导图）：节点树、展开收起、排序、增删改、关联章节 */
(function () {
  'use strict';

  var currentNovelId = null;
  var currentNodes = [];
  var chaptersMap = {};
  var collapsedSet = new Set();

  function el(id) { return document.getElementById(id); }
  function byOrder(a, b) { return (a.order || 0) - (b.order || 0); }
  function findNode(id) { return currentNodes.find(function (n) { return n.id === id; }); }

  // ---- 加载与渲染 ----

  function loadAndRender() {
    if (!currentNovelId) { renderEmpty(); return Promise.resolve(); }
    return Promise.all([
      db.getByNovel('chapters', currentNovelId),
      db.getByNovel('outline', currentNovelId)
    ]).then(function (results) {
      chaptersMap = {};
      results[0].forEach(function (c) { chaptersMap[c.id] = c; });
      currentNodes = results[1];
      renderTree();
    });
  }

  function renderEmpty() {
    el('outlineTree').innerHTML = '<div class="placeholder"><div class="placeholder-icon">🌳</div><p>先在书架创建一本小说</p></div>';
  }

  function renderTree() {
    var root = el('outlineTree');
    root.innerHTML = '';
    var roots = currentNodes.filter(function (n) { return !n.parentId; }).sort(byOrder);
    if (!roots.length) {
      root.innerHTML = '<div class="placeholder"><div class="placeholder-icon">🌳</div><p>还没有大纲节点</p><p class="placeholder-sub">点上方「＋ 添加节点」梳理你的章节结构</p></div>';
      return;
    }
    roots.forEach(function (n) { renderNode(n, root, 0); });
  }

  function renderNode(node, container, depth) {
    var children = currentNodes.filter(function (c) { return c.parentId === node.id; }).sort(byOrder);
    var hasChildren = children.length > 0;
    var isCollapsed = collapsedSet.has(node.id);

    var row = document.createElement('div');
    row.className = 'outline-row';
    row.style.paddingLeft = (depth * 22) + 'px';
    row.draggable = true;

    var arrow = document.createElement('button');
    arrow.className = 'outline-arrow' + (hasChildren ? '' : ' empty');
    arrow.textContent = hasChildren ? (isCollapsed ? '▸' : '▾') : '·';
    arrow.addEventListener('click', function (e) {
      e.stopPropagation();
      if (hasChildren) {
        if (isCollapsed) collapsedSet.delete(node.id); else collapsedSet.add(node.id);
        renderTree();
      }
    });

    var title = document.createElement('span');
    title.className = 'outline-title';
    title.textContent = node.title || '（未命名）';
    title.addEventListener('click', function (e) { e.stopPropagation(); editNode(node); });

    var ops = document.createElement('div');
    ops.className = 'outline-ops';
    ops.appendChild(opBtn('↑', function (e) { e.stopPropagation(); moveNode(node, -1); }));
    ops.appendChild(opBtn('↓', function (e) { e.stopPropagation(); moveNode(node, 1); }));
    ops.appendChild(opBtn('＋', function (e) { e.stopPropagation(); editNode(null, node.id); }));
    ops.appendChild(opBtn('✏️', function (e) { e.stopPropagation(); editNode(node); }));
    ops.appendChild(opBtn('🗑️', function (e) { e.stopPropagation(); deleteNode(node); }));

    row.appendChild(arrow);
    row.appendChild(title);
    if (node.chapterId && chaptersMap[node.chapterId]) {
      var chip = document.createElement('span');
      chip.className = 'chip outline-chip';
      chip.textContent = chaptersMap[node.chapterId].title;
      row.appendChild(chip);
    }
    row.appendChild(ops);

    // HTML5 拖拽（桌面）：拖到某节点上 = 放到它后面，成为其兄弟
    row.addEventListener('dragstart', function (e) {
      e.dataTransfer.setData('text/plain', node.id);
      e.dataTransfer.effectAllowed = 'move';
      row.classList.add('dragging');
    });
    row.addEventListener('dragend', function () { row.classList.remove('dragging'); });
    row.addEventListener('dragover', function (e) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; });
    row.addEventListener('drop', function (e) {
      e.preventDefault();
      var srcId = e.dataTransfer.getData('text/plain');
      if (srcId && srcId !== node.id) dropAfter(srcId, node.id);
    });

    container.appendChild(row);

    if (hasChildren && !isCollapsed) {
      var childContainer = document.createElement('div');
      childContainer.className = 'outline-children';
      children.forEach(function (c) { renderNode(c, childContainer, depth + 1); });
      container.appendChild(childContainer);
    }
  }

  function opBtn(icon, onClick) {
    var b = document.createElement('button');
    b.className = 'icon-btn';
    b.textContent = icon;
    b.addEventListener('click', onClick);
    return b;
  }

  // ---- 排序 ----

  function moveNode(node, dir) {
    var siblings = currentNodes.filter(function (n) { return n.parentId === node.parentId; }).sort(byOrder);
    var idx = siblings.findIndex(function (n) { return n.id === node.id; });
    var target = siblings[idx + dir];
    if (!target) return;
    var tmp = node.order; node.order = target.order; target.order = tmp;
    Promise.all([db.put('outline', node), db.put('outline', target)]).then(renderTree);
  }

  function dropAfter(srcId, targetId) {
    var src = findNode(srcId), target = findNode(targetId);
    if (!src || !target || src.id === target.id) return;
    if (isDescendant(target, src)) return; // 不能拖进自己的子孙
    src.parentId = target.parentId;
    var siblings = currentNodes.filter(function (n) { return n.parentId === target.parentId && n.id !== src.id; }).sort(byOrder);
    var idx = siblings.findIndex(function (n) { return n.id === target.id; });
    siblings.splice(idx + 1, 0, src);
    var updates = siblings.map(function (n, i) { n.order = i; return db.put('outline', n); });
    updates.push(db.put('outline', src));
    Promise.all(updates).then(renderTree);
  }

  function isDescendant(node, ancestor) {
    var p = node.parentId;
    while (p) {
      if (p === ancestor.id) return true;
      var parent = findNode(p);
      p = parent ? parent.parentId : null;
    }
    return false;
  }

  // ---- 增删改 ----

  function nextOrder(parentId) {
    var sibs = currentNodes.filter(function (n) { return n.parentId === parentId; });
    return sibs.length ? Math.max.apply(null, sibs.map(function (n) { return n.order || 0; })) + 1 : 0;
  }

  function editNode(node, parentHint) {
    var isNew = !node;
    var draft = node || {
      id: db.uid(), novelId: currentNovelId, parentId: parentHint || null,
      title: '', note: '', order: nextOrder(parentHint || null), chapterId: null
    };

    var body = document.createElement('div');

    body.appendChild(fieldLabel('标题'));
    var titleInput = document.createElement('input');
    titleInput.className = 'input';
    titleInput.value = draft.title || '';
    titleInput.placeholder = '节点标题';
    body.appendChild(titleInput);

    body.appendChild(fieldLabel('备注'));
    var noteInput = document.createElement('textarea');
    noteInput.className = 'textarea';
    noteInput.value = draft.note || '';
    noteInput.placeholder = '备注（可选）';
    noteInput.rows = 3;
    body.appendChild(noteInput);

    body.appendChild(fieldLabel('关联章节'));
    var chapterSel = document.createElement('select');
    chapterSel.className = 'input';
    [{ value: '', label: '（不关联）' }].concat(Object.keys(chaptersMap).map(function (id) {
      return { value: id, label: chaptersMap[id].title };
    })).forEach(function (o) {
      var opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      chapterSel.appendChild(opt);
    });
    chapterSel.value = draft.chapterId || '';
    body.appendChild(chapterSel);

    body.appendChild(fieldLabel('上级节点（移动位置用）'));
    var parentSel = document.createElement('select');
    parentSel.className = 'input';
    [{ value: '', label: '（作为一级节点）' }].concat(
      currentNodes.filter(function (n) { return n.id !== draft.id && !isDescendant(n, draft); })
        .sort(function (a, b) { return (a.title || '').localeCompare(b.title || ''); })
        .map(function (n) { return { value: n.id, label: (n.title || '未命名') }; })
    ).forEach(function (o) {
      var opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      parentSel.appendChild(opt);
    });
    parentSel.value = draft.parentId || '';
    body.appendChild(parentSel);

    app.showModal({
      title: isNew ? '添加节点' : '编辑节点',
      body: body,
      actions: [
        { label: '取消' },
        {
          label: '保存', primary: true, onClick: function () {
            var t = titleInput.value.trim();
            if (!t) { app.toast('标题不能为空'); return false; }
            draft.title = t;
            draft.note = noteInput.value.trim();
            draft.chapterId = chapterSel.value || null;
            draft.parentId = parentSel.value || null;
            db.put('outline', draft).then(renderTree);
          }
        }
      ]
    });
  }

  function deleteNode(node) {
    app.showModal({
      title: '删除节点',
      body: '确定删除「' + (node.title || '未命名') + '」吗？它的所有子节点也会一并删除。',
      actions: [
        { label: '取消' },
        {
          label: '删除', primary: true, onClick: function () {
            var ids = collectDescendants(node.id).concat([node.id]);
            Promise.all(ids.map(function (id) { return db.del('outline', id); })).then(loadAndRender);
          }
        }
      ]
    });
  }

  function collectDescendants(id) {
    var ids = [];
    currentNodes.forEach(function (n) {
      if (n.parentId === id) { ids.push(n.id); ids = ids.concat(collectDescendants(n.id)); }
    });
    return ids;
  }

  function fieldLabel(text) {
    var l = document.createElement('div');
    l.className = 'field-label';
    l.textContent = text;
    return l;
  }

  // ---- 小说选择器 ----

  function notifyOthers() {
    if (window.timeline && window.timeline.refresh) window.timeline.refresh();
    if (window.characters && window.characters.refresh) window.characters.refresh();
  }

  function initNovelSelect() {
    var sel = el('materialNovelSelect');
    if (!sel) return Promise.resolve();
    return db.getAll('novels').then(function (novels) {
      novels.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
      sel.innerHTML = '';
      if (!novels.length) {
        var opt = document.createElement('option');
        opt.value = '';
        opt.textContent = '（先在书架创建小说）';
        sel.appendChild(opt);
        currentNovelId = null;
        renderEmpty();
        return;
      }
      novels.forEach(function (n) {
        var o = document.createElement('option');
        o.value = n.id;
        o.textContent = n.title;
        sel.appendChild(o);
      });
      db.get('settings', 'app').then(function (s) {
        var lastId = s && s.lastNovelId;
        var chosen = (lastId && novels.find(function (n) { return n.id === lastId; })) || novels[0];
        sel.value = chosen.id;
        currentNovelId = chosen.id;
        loadAndRender();
        notifyOthers();
      });
    });
  }

  function bindTabs() {
    var tabs = document.querySelectorAll('.material-tabs [data-mtab]');
    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        tabs.forEach(function (x) { x.classList.toggle('active', x === t); });
        ['outline', 'timeline', 'characters'].forEach(function (k) {
          var p = el('panel-' + k);
          if (p) p.hidden = t.getAttribute('data-mtab') !== k;
        });
      });
    });
  }

  function init() {
    initNovelSelect();
    bindTabs();
    var addRoot = el('outlineAddRoot');
    if (addRoot) addRoot.addEventListener('click', function () { editNode(null, null); });
    var sel = el('materialNovelSelect');
    if (sel) sel.addEventListener('change', function () { currentNovelId = sel.value; loadAndRender(); notifyOthers(); });
  }

  window.outline = { refresh: initNovelSelect };

  // 跳转到资料页某小说某标签（供全局搜索等调用）
  window.openMaterials = function (novelId, tabKey) {
    app.showPage('materials');
    var sel = el('materialNovelSelect');
    if (sel) sel.value = novelId;
    currentNovelId = novelId;
    loadAndRender();
    notifyOthers();
    var tab = document.querySelector('.material-tabs [data-mtab="' + tabKey + '"]');
    if (tab) tab.click();
  };

  init();
})();
