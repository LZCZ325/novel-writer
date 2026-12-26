/* 人物简介：人物卡片 + 字段编辑 */
(function () {
  'use strict';

  var currentNovelId = null;
  var currentChars = [];

  var FIELD_DEFS = [
    { key: 'name', label: '姓名', type: 'input', required: true },
    { key: 'alias', label: '别称', type: 'input' },
    { key: 'gender', label: '性别', type: 'input' },
    { key: 'age', label: '年龄', type: 'input' },
    { key: 'identity', label: '身份', type: 'input' },
    { key: 'appearance', label: '外貌', type: 'textarea' },
    { key: 'personality', label: '性格', type: 'textarea' },
    { key: 'relation', label: '关系', type: 'textarea' },
    { key: 'note', label: '备注', type: 'textarea' }
  ];

  function el(id) { return document.getElementById(id); }

  function refresh() {
    var sel = el('materialNovelSelect');
    var id = sel ? sel.value : null;
    if (!id) { currentNovelId = null; renderEmpty(); return; }
    currentNovelId = id;
    load();
  }

  function load() {
    return db.getByNovel('characters', currentNovelId).then(function (list) {
      currentChars = list;
      render();
    });
  }

  function renderEmpty() {
    el('characterList').innerHTML = '<div class="placeholder"><div class="placeholder-icon">👤</div><p>先在书架创建一本小说</p></div>';
  }

  function render() {
    var root = el('characterList');
    root.innerHTML = '';
    if (!currentChars.length) {
      root.innerHTML = '<div class="placeholder"><div class="placeholder-icon">👤</div><p>还没有人物</p><p class="placeholder-sub">点上方「＋ 添加人物」建立角色档案</p></div>';
      return;
    }
    currentChars.forEach(function (c) { root.appendChild(cardRow(c)); });
  }

  function cardRow(c) {
    var card = document.createElement('div');
    card.className = 'char-card';
    card.addEventListener('click', function () { editChar(c); });

    var avatar = document.createElement('div');
    avatar.className = 'char-avatar';
    avatar.textContent = (c.name || '?').slice(0, 1);

    var info = document.createElement('div');
    info.className = 'char-info';

    var name = document.createElement('div');
    name.className = 'char-name';
    name.textContent = c.name || '（未命名）';
    if (c.alias) {
      var alias = document.createElement('span');
      alias.className = 'char-alias';
      alias.textContent = '别称：' + c.alias;
      name.appendChild(alias);
    }
    info.appendChild(name);

    var metaParts = [c.gender, c.age, c.identity].filter(Boolean);
    if (metaParts.length) {
      var meta = document.createElement('div');
      meta.className = 'char-meta';
      meta.textContent = metaParts.join(' · ');
      info.appendChild(meta);
    }

    var details = [];
    if (c.appearance) details.push('外貌：' + c.appearance);
    if (c.personality) details.push('性格：' + c.personality);
    if (c.relation) details.push('关系：' + c.relation);
    if (c.note) details.push('备注：' + c.note);
    if (details.length) {
      var detail = document.createElement('div');
      detail.className = 'char-detail';
      detail.textContent = details.join('\n');
      info.appendChild(detail);
    }

    var ops = document.createElement('div');
    ops.className = 'char-ops';
    ops.appendChild(opBtn('✏️', function (e) { e.stopPropagation(); editChar(c); }));
    ops.appendChild(opBtn('🗑️', function (e) { e.stopPropagation(); deleteChar(c); }));

    card.appendChild(avatar);
    card.appendChild(info);
    card.appendChild(ops);
    return card;
  }

  function opBtn(icon, onClick) {
    var b = document.createElement('button');
    b.className = 'icon-btn';
    b.textContent = icon;
    b.addEventListener('click', onClick);
    return b;
  }

  function editChar(c) {
    var isNew = !c;
    var draft = c || {
      id: db.uid(), novelId: currentNovelId, name: '', alias: '', gender: '', age: '',
      identity: '', appearance: '', personality: '', relation: '', note: ''
    };

    var body = document.createElement('div');
    var inputs = {};
    FIELD_DEFS.forEach(function (f) {
      body.appendChild(fieldLabel(f.label + (f.required ? '（必填）' : '')));
      var inp;
      if (f.type === 'textarea') {
        inp = document.createElement('textarea');
        inp.className = 'textarea';
        inp.rows = 2;
      } else {
        inp = document.createElement('input');
        inp.className = 'input';
      }
      inp.value = draft[f.key] || '';
      body.appendChild(inp);
      inputs[f.key] = inp;
    });

    app.showModal({
      title: isNew ? '添加人物' : '编辑人物',
      body: body,
      actions: [
        { label: '取消' },
        {
          label: '保存', primary: true, onClick: function () {
            var name = inputs.name.value.trim();
            if (!name) { app.toast('姓名不能为空'); return false; }
            FIELD_DEFS.forEach(function (f) { draft[f.key] = inputs[f.key].value.trim(); });
            draft.name = name;
            db.put('characters', draft).then(render);
          }
        }
      ]
    });
  }

  function deleteChar(c) {
    app.showModal({
      title: '删除人物',
      body: '确定删除「' + (c.name || '未命名') + '」吗？时间线里对它的引用会一并清除。',
      actions: [
        { label: '取消' },
        {
          label: '删除', primary: true, onClick: function () {
            db.del('characters', c.id).then(function () {
              return db.getByNovel('timeline', currentNovelId).then(function (items) {
                return Promise.all(items.filter(function (i) {
                  return (i.characterIds || []).indexOf(c.id) >= 0;
                }).map(function (i) {
                  i.characterIds = i.characterIds.filter(function (x) { return x !== c.id; });
                  return db.put('timeline', i);
                }));
              });
            }).then(function () {
              if (window.timeline && window.timeline.refresh) window.timeline.refresh();
              load();
            });
          }
        }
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
    var add = el('characterAddBtn');
    if (add) add.addEventListener('click', function () { editChar(null); });
    var sel = el('materialNovelSelect');
    if (sel) sel.addEventListener('change', refresh);
  }

  window.characters = { refresh: refresh };
  init();
})();
