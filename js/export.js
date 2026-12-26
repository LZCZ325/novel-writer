/* 导出 Word 兼容文档（.doc，HTML 格式，Word / WPS 均可打开编辑） */
(function () {
  'use strict';

  function byOrder(a, b) { return (a.order || 0) - (b.order || 0); }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function contentToHtml(content) {
    if (!content) return '';
    return content.split(/\n+/).filter(function (p) { return p.trim(); })
      .map(function (p) { return '<p>' + escapeHtml(p.trim()) + '</p>'; }).join('\n');
  }

  function docHtml(title, bodyHtml) {
    return '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">\n' +
      '<head><meta charset="utf-8"><title>' + escapeHtml(title) + '</title>' +
      '<style>body{font-family:宋体,SimSun,serif;font-size:12pt;line-height:1.6;}h1{font-size:20pt;text-align:center;}h2{font-size:16pt;}</style></head>\n' +
      '<body>' + bodyHtml + '</body></html>';
  }

  function download(filename, html) {
    var blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportNovel(novelId) {
    return db.get('novels', novelId).then(function (novel) {
      if (!novel) return;
      return db.getByNovel('chapters', novelId).then(function (chapters) {
        chapters.sort(byOrder);
        var body = '<h1>' + escapeHtml(novel.title) + '</h1>\n';
        chapters.forEach(function (c) {
          body += '<h2>' + escapeHtml(c.title || '') + '</h2>\n' + contentToHtml(c.content) + '\n';
        });
        download(novel.title + '.doc', docHtml(novel.title, body));
      });
    });
  }

  function exportChapter(chapterId) {
    return db.get('chapters', chapterId).then(function (c) {
      if (!c) return;
      return db.get('novels', c.novelId).then(function (novel) {
        var body = '<h1>' + escapeHtml(novel ? novel.title : '') + '</h1>\n' +
          '<h2>' + escapeHtml(c.title || '') + '</h2>\n' + contentToHtml(c.content);
        download((novel ? novel.title : '文档') + '-' + (c.title || '章节') + '.doc', docHtml(c.title || '章节', body));
      });
    });
  }

  function exportMaterials(novelId) {
    return db.get('novels', novelId).then(function (novel) {
      if (!novel) return;
      return Promise.all([
        db.getByNovel('outline', novelId),
        db.getByNovel('characters', novelId),
        db.getByNovel('timeline', novelId)
      ]).then(function (rs) {
        var outline = rs[0], chars = rs[1], timeline = rs[2];
        var charsMap = {};
        chars.forEach(function (c) { charsMap[c.id] = c; });
        var body = '<h1>' + escapeHtml(novel.title) + '（资料）</h1>\n';
        body += '<h2>大纲</h2>\n' + outlineToHtml(outline) + '\n';
        body += '<h2>人物</h2>\n' + charsToHtml(chars) + '\n';
        body += '<h2>时间线</h2>\n' + timelineToHtml(timeline, charsMap);
        download(novel.title + '-资料.doc', docHtml(novel.title + '（资料）', body));
      });
    });
  }

  function outlineToHtml(nodes) {
    function nodeHtml(node) {
      var children = nodes.filter(function (c) { return c.parentId === node.id; }).sort(byOrder);
      var html = '<li>' + escapeHtml(node.title || '未命名');
      if (node.note) html += ' — ' + escapeHtml(node.note);
      if (children.length) html += '<ul>' + children.map(nodeHtml).join('') + '</ul>';
      return html + '</li>';
    }
    var roots = nodes.filter(function (n) { return !n.parentId; }).sort(byOrder);
    if (!roots.length) return '<p>（暂无大纲）</p>';
    return '<ul>' + roots.map(nodeHtml).join('') + '</ul>';
  }

  function charsToHtml(chars) {
    if (!chars.length) return '<p>（暂无人物）</p>';
    return chars.map(function (c) {
      var lines = [];
      if (c.alias) lines.push('别称：' + c.alias);
      if (c.gender) lines.push('性别：' + c.gender);
      if (c.age) lines.push('年龄：' + c.age);
      if (c.identity) lines.push('身份：' + c.identity);
      if (c.appearance) lines.push('外貌：' + c.appearance);
      if (c.personality) lines.push('性格：' + c.personality);
      if (c.relation) lines.push('关系：' + c.relation);
      if (c.note) lines.push('备注：' + c.note);
      return '<h3>' + escapeHtml(c.name || '未命名') + '</h3><p>' + lines.map(escapeHtml).join('<br>') + '</p>';
    }).join('');
  }

  function timelineToHtml(items, charsMap) {
    items.sort(byOrder);
    if (!items.length) return '<p>（暂无时间线）</p>';
    return items.map(function (i) {
      var html = '<p><b>' + escapeHtml(i.timePoint || '') + '</b> ' + escapeHtml(i.title || '未命名');
      if (i.description) html += '<br>' + escapeHtml(i.description);
      var tags = [];
      (i.characterIds || []).forEach(function (cid) { if (charsMap[cid]) tags.push(charsMap[cid].name); });
      if (tags.length) html += '<br>人物：' + escapeHtml(tags.join('、'));
      return html + '</p>';
    }).join('');
  }

  window.exporter = { novel: exportNovel, chapter: exportChapter, materials: exportMaterials };
})();
