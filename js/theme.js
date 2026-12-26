/* 主题管理：light / dark / system（跟随系统） */
(function () {
  'use strict';

  var KEY = 'nw-theme';
  var root = document.documentElement;

  function systemPrefersDark() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function resolveTheme(pref) {
    if (pref === 'system') return systemPrefersDark() ? 'dark' : 'light';
    return pref === 'dark' ? 'dark' : 'light';
  }

  function getPref() {
    try { return localStorage.getItem(KEY) || 'system'; } catch (e) { return 'system'; }
  }

  function updateUI() {
    var resolved = root.dataset.theme || 'light';
    var toggle = document.getElementById('themeToggle');
    if (toggle) toggle.textContent = resolved === 'dark' ? '☀️' : '🌙';

    var seg = document.getElementById('themeSegmented');
    if (seg) {
      seg.querySelectorAll('[data-theme-opt]').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-theme-opt') === getPref());
      });
    }
  }

  function apply() {
    root.dataset.theme = resolveTheme(getPref());
    updateUI();
  }

  function setPref(pref) {
    try { localStorage.setItem(KEY, pref); } catch (e) {}
    apply();
  }

  // system 模式下跟随系统变化
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
      if (getPref() === 'system') apply();
    });
  }

  window.theme = { apply: apply, setPref: setPref, getPref: getPref };

  apply();
})();
