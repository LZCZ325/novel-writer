/* 写作小浮窗：可拖动，随时查看大纲 / 时间线 / 人物 */
(function () {
  'use strict';

  function el(id) { return document.getElementById(id); }
  function byOrder(a, b) { return (a.order || 0) - (b.order || 0); }

  var panel, head, fab, dragState = null;

  function refresh() {
    var novelId = window.currentNovelId;
    if (!novelId) return;
    loadOutline(novelId);
    loadTimeline(novelId);
    loadCharacters(novelId);
  }

  function loadOutline(novelId) {
    db.getByNovel('outline', novelId).then(function (nodes) {
      var root = el('floatOutline');
      root.innerHTML = '';
      var roots = nodes.filter(function (n) { return !n.parentId; }).sort(byOrder);
      if (!roots.length) { root.innerHTML = '<div class="float-empty">暂无大纲</div>'; return; }
      function walk(node, depth) {
        var div = document.createElement('div');
        div.className = 'float-node';
        div.style.paddingLeft = (depth * 14) + 'px';
        div.textContent = node.title || '（未命名）';
        root.appendChild(div);
        nodes.filter(function (c) { return c.parentId === node.id; }).sort(byOrder).forEach(function (c) { walk(c, depth + 1); });
      }
      roots.forEach(function (n) { walk(n, 0); });
    });
  }

  function loadTimeline(novelId) {
    db.getByNovel('timeline', novelId).then(function (items) {
      var root = el('floatTimeline');
      root.innerHTML = '';
      items.sort(byOrder);
      if (!items.length) { root.innerHTML = '<div class="float-empty">暂无时间线</div>'; return; }
      items.forEach(function (i) {
        var div = document.createElement('div');
        div.className = 'float-item';
        var time = document.createElement('div');
        time.className = 'float-item-time';
        time.textContent = i.timePoint || '';
        var title = document.createElement('div');
        title.className = 'float-item-title';
        title.textContent = i.title || '（未命名）';
        div.appendChild(time);
        div.appendChild(title);
        root.appendChild(div);
      });
    });
  }

  function loadCharacters(novelId) {
    db.getByNovel('characters', novelId).then(function (chars) {
      var root = el('floatCharacters');
      root.innerHTML = '';
      if (!chars.length) { root.innerHTML = '<div class="float-empty">暂无人物</div>'; return; }
      chars.forEach(function (c) {
        var div = document.createElement('div');
        div.className = 'float-char';
        var meta = [c.gender, c.age, c.identity].filter(Boolean).join(' · ');
        div.textContent = c.name + (meta ? '（' + meta + '）' : '');
        root.appendChild(div);
      });
    });
  }

  function startDrag(e) {
    if (e.target.closest('.float-tabs') || e.target.closest('.icon-btn')) return;
    var rect = panel.getBoundingClientRect();
    dragState = { x: e.clientX, y: e.clientY, left: rect.left, top: rect.top };
    panel.style.left = rect.left + 'px';
    panel.style.top = rect.top + 'px';
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    panel.classList.add('dragging');
    head.setPointerCapture(e.pointerId);
  }
  function onMove(e) {
    if (!dragState) return;
    panel.style.left = (dragState.left + (e.clientX - dragState.x)) + 'px';
    panel.style.top = (dragState.top + (e.clientY - dragState.y)) + 'px';
  }
  function endDrag() {
    dragState = null;
    panel.classList.remove('dragging');
  }

  function toggle() {
    var hidden = panel.hidden;
    panel.hidden = !hidden;
    if (!hidden) refresh();
  }

  function bindTabs() {
    var tabs = document.querySelectorAll('.float-tabs [data-ftab]');
    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        tabs.forEach(function (x) { x.classList.toggle('active', x === t); });
        ['outline', 'timeline', 'characters'].forEach(function (k) {
          el('float' + k.charAt(0).toUpperCase() + k.slice(1)).hidden = t.getAttribute('data-ftab') !== k;
        });
      });
    });
  }

  function init() {
    panel = el('floatPanel');
    head = el('floatHead');
    fab = el('floatToggle');
    if (!panel || !fab) return;
    fab.addEventListener('click', toggle);
    el('floatMinimize').addEventListener('click', function () { panel.hidden = true; });
    head.addEventListener('pointerdown', startDrag);
    head.addEventListener('pointermove', onMove);
    head.addEventListener('pointerup', endDrag);
    head.addEventListener('pointercancel', endDrag);
    bindTabs();
  }

  window.floatPanel = { refresh: refresh };
  init();
})();
