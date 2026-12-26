/* 全局搜索：小说 / 章节 / 大纲 / 时间线 / 人物 */
(function () {
  'use strict';

  function match(s, kw) { return s ? s.toLowerCase().indexOf(kw) >= 0 : false; }

  function run(keyword) {
    var kw = keyword.trim().toLowerCase();
    if (!kw) return Promise.resolve(null);
    return db.getAll('novels').then(function (novels) {
      var novelMap = {};
      novels.forEach(function (n) { novelMap[n.id] = n; });
      return Promise.all([
        Promise.resolve(novels),
        db.getAll('chapters'),
        db.getAll('outline'),
        db.getAll('timeline'),
        db.getAll('characters')
      ]).then(function (rs) {
        var chapters = rs[1], outline = rs[2], timeline = rs[3], characters = rs[4];
        var result = { novels: [], chapters: [], outline: [], timeline: [], characters: [] };

        novels.forEach(function (n) {
          if (match(n.title, kw) || (n.tags || []).some(function (t) { return match(t, kw); })) result.novels.push(n);
        });
        chapters.forEach(function (c) {
          if (match(c.title, kw) || match(c.content, kw)) result.chapters.push({ chapter: c, novel: novelMap[c.novelId] });
        });
        outline.forEach(function (o) {
          if (match(o.title, kw) || match(o.note, kw)) result.outline.push({ node: o, novel: novelMap[o.novelId] });
        });
        timeline.forEach(function (t) {
          if (match(t.timePoint, kw) || match(t.title, kw) || match(t.description, kw)) result.timeline.push({ item: t, novel: novelMap[t.novelId] });
        });
        characters.forEach(function (ch) {
          var fields = [ch.name, ch.alias, ch.gender, ch.age, ch.identity, ch.appearance, ch.personality, ch.relation, ch.note].filter(Boolean).join(' ');
          if (match(fields, kw)) result.characters.push({ char: ch, novel: novelMap[ch.novelId] });
        });
        return result;
      });
    });
  }

  function render(result) {
    var root = document.getElementById('searchResults');
    if (!root) return;
    root.innerHTML = '';
    var total = result.novels.length + result.chapters.length + result.outline.length + result.timeline.length + result.characters.length;
    if (!total) {
      root.innerHTML = '<div class="placeholder"><div class="placeholder-icon">🔍</div><p>没有找到相关内容</p></div>';
      return;
    }

    addGroup(root, '小说', result.novels,
      function (n) { window.openNovel(n.id); },
      function (n) { return n.title; });

    addGroup(root, '章节', result.chapters,
      function (x) { window.openNovel(x.chapter.novelId, x.chapter.id); },
      function (x) { return (x.novel ? '《' + x.novel.title + '》' : '') + (x.chapter.title || '未命名'); });

    addGroup(root, '大纲', result.outline,
      function (x) { window.openMaterials(x.node.novelId, 'outline'); },
      function (x) { return (x.novel ? '《' + x.novel.title + '》' : '') + (x.node.title || '未命名'); });

    addGroup(root, '时间线', result.timeline,
      function (x) { window.openMaterials(x.item.novelId, 'timeline'); },
      function (x) { return (x.item.timePoint ? x.item.timePoint + ' ' : '') + (x.item.title || '未命名'); });

    addGroup(root, '人物', result.characters,
      function (x) { window.openMaterials(x.char.novelId, 'characters'); },
      function (x) { return (x.novel ? '《' + x.novel.title + '》' : '') + (x.char.name || '未命名'); });
  }

  function addGroup(root, label, items, onClick, getText) {
    if (!items.length) return;
    var g = document.createElement('div');
    g.className = 'search-group';
    var h = document.createElement('div');
    h.className = 'search-group-title';
    h.textContent = label + '（' + items.length + '）';
    g.appendChild(h);
    items.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'search-row';
      row.textContent = getText(item);
      row.addEventListener('click', function () { onClick(item); });
      g.appendChild(row);
    });
    root.appendChild(g);
  }

  window.search = { run: run, render: render };
})();
