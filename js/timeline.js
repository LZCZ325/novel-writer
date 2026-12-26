/* 时间线：按时间点排列的事件，可关联人物与章节 */
(function () {
  'use strict';

  var currentNovelId = null;
  var currentItems = [];
  var charactersMap = {};
  var chaptersMap = {};

  function el(id) { return document.getElementById(id); }
  function byOrder(a, b) { return (a.order || 0) - (b.order || 0); }

  function refresh() {
    var sel = el('materialNovelSelect');
    var id = sel ? sel.value : null;
    if (!id) { currentNovelId = null; renderEmpty(); return; }
    currentNovelId = id;
    load();
  }

  function load() {
    return Promise.all([
      db.getByNovel('timeline', currentNovelId),
      db.getByNovel('characters', currentNovelId),
      db.getByNovel('chapters', currentNovelId)
    ]).then(function (results) {
      currentItems = results[0].sort(byOrder);
      charactersMap = {};
      results[1].forEach(function (c) { charactersMap[c.id] = c; });
      chaptersMap = {};
      results[2].forEach(function (c) { chaptersMap[c.id] = c; });
      render();
    });
  }

  function renderEmpty() {
    el('timelineList').innerHTML = '<div class="placeholder"><div class="placeholder-icon">🕐</div><p>先在书架创建一本小说</p></div>';
  }

  function render() {
    var root = el('timelineList');
    root.innerHTML = '';
    if (!currentItems.length) {
      root.innerHTML = '<div class="placeholder"><div class="placeholder-icon">🕐</div><p>还没有时间线事件</p><p class="placeholder-sub">点上方「＋ 添加事件」梳理剧情时间</p></div>';
      return;
    }
    currentItems.forEach(function (item) { root.appendChild(itemRow(item)); });
  }

  function itemRow(item) {
    var row = document.createElement('div');
    row.className = 'timeline-item';

    var head = document.createElement('div');
    head.className = 'timeline-head';

    var time = document.createElement('span');
    time.className = 'timeline-time';
    time.textContent = item.timePoint || '（未标时间）';

    var title = document.createElement('span');
    title.className = 'timeline-title';
    title.textContent = item.title || '（未命名）';

    var ops = document.createElement('div');
    ops.className = 'timeline-ops';
    ops.appendChild(opBtn('↑', function (e) { e.stopPropagation(); moveItem(item, -1); }));
    ops.appendChild(opBtn('↓', function (e) { e.stopPropagation(); moveItem(item, 1); }));
    ops.appendChild(opBtn('✏️', function (e) { e.stopPropagation(); editItem(item); }));
    ops.appendChild(opBtn('🗑️', function (e) { e.stopPropagation(); deleteItem(item); }));

    head.appendChild(time);
    head.appendChild(title);
    head.appendChild(ops);
    row.appendChild(head);

    if (item.description) {
      var desc = document.createElement('div');
      desc.className = 'timeline-desc';
      desc.textContent = item.description;
      row.appendChild(desc);
    }

    var tags = [];
    (item.characterIds || []).forEach(function (cid) {
      if (charactersMap[cid]) tags.push(charactersMap[cid].name);
    });
    if (item.chapterId && chaptersMap[item.chapterId]) tags.push('章节：' + chaptersMap[item.chapterId].title);
    if (tags.length) {
      var tagRow = document.createElement('div');
      tagRow.className = 'timeline-tags';
      tags.forEach(function (t) {
        var chip = document.createElement('span');
        chip.className = 'chip';
        chip.textContent = t;
        tagRow.appendChild(chip);
      });
      row.appendChild(tagRow);
    }

    return row;
  }

  function opBtn(icon, onClick) {
    var b = document.createElement('button');
    b.className = 'icon-btn';
    b.textContent = icon;
    b.addEventListener('click', onClick);
    return b;
  }

  function moveItem(item, dir) {
    var siblings = currentItems.slice().sort(byOrder);
    var idx = siblings.findIndex(function (i) { return i.id === item.id; });
    var target = siblings[idx + dir];
    if (!target) return;
    var tmp = item.order; item.order = target.order; target.order = tmp;
    Promise.all([db.put('timeline', item), db.put('timeline', target)]).then(render);
  }

  function nextOrder() {
    return currentItems.length ? Math.max.apply(null, currentItems.map(function (i) { return i.order || 0; })) + 1 : 0;
  }

  function editItem(item) {
    var isNew = !item;
    var draft = item || {
      id: db.uid(), novelId: currentNovelId, timePoint: '', title: '', description: '',
      characterIds: [], chapterId: null, order: nextOrder()
    };

    var body = document.createElement('div');

    body.appendChild(fieldLabel('时间点'));
    var timeInput = document.createElement('input');
    timeInput.className = 'input';
    timeInput.value = draft.timePoint || '';
    timeInput.placeholder = '如：第一卷·第一章 或 2026-01-01';
    body.appendChild(timeInput);

    body.appendChild(fieldLabel('事件标题'));
    var titleInput = document.createElement('input');
    titleInput.className = 'input';
    titleInput.value = draft.title || '';
    titleInput.placeholder = '发生了什么';
    body.appendChild(titleInput);

    body.appendChild(fieldLabel('描述'));
    var descInput = document.createElement('textarea');
    descInput.className = 'textarea';
    descInput.value = draft.description || '';
    descInput.rows = 3;
    body.appendChild(descInput);

    body.appendChild(fieldLabel('关联人物'));
    var charBox = document.createElement('div');
    charBox.className = 'checkbox-group';
    var charList = Object.keys(charactersMap).map(function (k) { return charactersMap[k]; });
    if (!charList.length) {
      var hint = document.createElement('div');
      hint.className = 'muted';
      hint.textContent = '（暂无人物，可在「人物」标签里添加）';
      charBox.appendChild(hint);
    } else {
      charList.forEach(function (c) {
        var label = document.createElement('label');
        label.className = 'checkbox-row';
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = c.id;
        cb.checked = (draft.characterIds || []).indexOf(c.id) >= 0;
        var span = document.createElement('span');
        span.textContent = c.name;
        label.appendChild(cb);
        label.appendChild(span);
        charBox.appendChild(label);
      });
    }
    body.appendChild(charBox);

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

    app.showModal({
      title: isNew ? '添加事件' : '编辑事件',
      body: body,
      actions: [
        { label: '取消' },
        {
          label: '保存', primary: true, onClick: function () {
            var t = titleInput.value.trim();
            if (!t) { app.toast('标题不能为空'); return false; }
            var selectedChars = [];
            charBox.querySelectorAll('input[type=checkbox]:checked').forEach(function (cb) { selectedChars.push(cb.value); });
            draft.timePoint = timeInput.value.trim();
            draft.title = t;
            draft.description = descInput.value.trim();
            draft.characterIds = selectedChars;
            draft.chapterId = chapterSel.value || null;
            db.put('timeline', draft).then(render);
          }
        }
      ]
    });
  }

  function deleteItem(item) {
    app.showModal({
      title: '删除事件',
      body: '确定删除「' + (item.title || '未命名') + '」吗？',
      actions: [
        { label: '取消' },
        { label: '删除', primary: true, onClick: function () { db.del('timeline', item.id).then(load); } }
      ]
    });
  }

  function fieldLabel(text) {
    var l = document.createElement('div');
    l.className = 'field-label';
    l.textContent = text;
    return l;
  }

  function init() {
    var add = el('timelineAddBtn');
    if (add) add.addEventListener('click', function () { editItem(null); });
    var sel = el('materialNovelSelect');
    if (sel) sel.addEventListener('change', refresh);
  }

  window.timeline = { refresh: refresh };
  init();
})();
