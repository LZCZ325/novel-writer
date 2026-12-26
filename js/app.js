/* 应用总控：底部导航切换 + 顶栏主题快捷切换 */
(function () {
  'use strict';

  var titleMap = { library: '书架', materials: '资料', settings: '设置' };
  var titleEl = document.getElementById('pageTitle');
  var tabs = document.querySelectorAll('.app-tabbar .tab');
  var pages = document.querySelectorAll('.app-main .page');

  function showPage(name) {
    if (name === 'editor') {
      document.body.classList.add('editing');
      return;
    }
    document.body.classList.remove('editing');
    pages.forEach(function (p) { p.classList.toggle('active', p.id === 'page-' + name); });
    tabs.forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-page') === name); });
    if (titleEl) titleEl.textContent = titleMap[name] || '书架';
    if (name === 'materials' && window.outline && window.outline.refresh) window.outline.refresh();
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () { showPage(tab.getAttribute('data-page')); });
  });

  // 顶栏快捷切换（在明/暗之间切换）
  var toggle = document.getElementById('themeToggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var resolved = document.documentElement.dataset.theme;
      theme.setPref(resolved === 'dark' ? 'light' : 'dark');
    });
  }

  // 设置页里的主题分段选择
  var seg = document.getElementById('themeSegmented');
  if (seg) {
    seg.querySelectorAll('[data-theme-opt]').forEach(function (b) {
      b.addEventListener('click', function () { theme.setPref(b.getAttribute('data-theme-opt')); });
    });
  }

  // 轻提示
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { t.classList.remove('show'); }, 2000);
  }

  // 通用弹窗
  function showModal(opts) {
    var mask = document.getElementById('modalMask');
    var titleEl = document.getElementById('modalTitle');
    var bodyEl = document.getElementById('modalBody');
    var actionsEl = document.getElementById('modalActions');
    if (!mask) return;

    titleEl.textContent = opts.title || '';
    bodyEl.innerHTML = '';
    if (typeof opts.body === 'string') {
      bodyEl.textContent = opts.body;
    } else if (opts.body) {
      bodyEl.appendChild(opts.body);
    }

    actionsEl.innerHTML = '';
    (opts.actions || [{ label: '确定' }]).forEach(function (a) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn' + (a.primary ? '' : ' ghost');
      btn.textContent = a.label;
      btn.addEventListener('click', function () {
        var r = a.onClick ? a.onClick() : undefined;
        if (r !== false) close();
      });
      actionsEl.appendChild(btn);
    });

    mask.hidden = false;
    function close() { mask.hidden = true; }
    return close;
  }

  window.app = { showPage: showPage, toast: toast, showModal: showModal };
})();
