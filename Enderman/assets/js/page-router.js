/* 暖灯小站 · 站内视图路由
   主页与实用工具是同一文档中的两个视图：切换只改 DOM 可见性、标题和地址栏，
   页面文档从不卸载，所以两个常驻 <audio> 不会被暂停或重新开始。
   GitHub Pages 不能把音频带到一次真正的文档跳转里；直接打开 实用工具.html
   时会先落到 index.html#tools，再由这里接管后续所有站内跳转。 */
(function () {
  'use strict';

  var indexView = document.getElementById('index-view');
  var toolsView = document.getElementById('tools-view');
  if (!indexView || !toolsView) return;

  var root = document.documentElement;
  var skipLink = document.querySelector('.skip-link');
  var metaDescription = document.getElementById('metaDescription');
  var ogTitle = document.getElementById('ogTitle');
  var ogDescription = document.getElementById('ogDescription');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var META = {
    index: {
      title: document.title,
      description: metaDescription ? metaDescription.getAttribute('content') : '',
      ogTitle: ogTitle ? ogTitle.getAttribute('content') : document.title,
      ogDescription: ogDescription ? ogDescription.getAttribute('content') : ''
    },
    tools: {
      title: '实用工具 · 超级末影人',
      description: '超级末影人的实用工具间，先留个空房间，以后想到什么好用的再慢慢做。',
      ogTitle: '实用工具 · 超级末影人',
      ogDescription: '这间小屋暂时还空着。以后大概会放一些顺手的、真的能用上的小工具。'
    }
  };

  var currentView = null;
  var indexScroll = 0;

  function pageName() {
    try {
      return decodeURIComponent(window.location.pathname.split('/').pop() || '');
    } catch (error) {
      return '';
    }
  }

  function viewFromLocation() {
    var state = window.history.state;
    if (state && (state.view === 'tools' || state.view === 'index')) return state.view;
    if (pageName() === '实用工具.html' || window.location.hash === '#tools') return 'tools';
    return 'index';
  }

  function paintMeta(view) {
    var meta = META[view];
    document.title = meta.title;
    if (metaDescription) metaDescription.setAttribute('content', meta.description);
    if (ogTitle) ogTitle.setAttribute('content', meta.ogTitle);
    if (ogDescription) ogDescription.setAttribute('content', meta.ogDescription);
  }

  function replayEnter(viewElement) {
    if (reduceMotion.matches) return;
    viewElement.classList.remove('view-enter');
    void viewElement.offsetWidth;
    viewElement.classList.add('view-enter');
  }

  function showView(view, options) {
    options = options || {};
    var isTools = view === 'tools';
    var changed = currentView !== view;

    if (changed && currentView === 'index' && !indexView.hidden) indexScroll = window.scrollY;

    indexView.hidden = isTools;
    toolsView.hidden = !isTools;
    root.dataset.view = view;
    currentView = view;
    paintMeta(view);
    if (skipLink) skipLink.setAttribute('href', isTools ? '#tools-main' : '#main');

    if (changed) replayEnter(isTools ? toolsView : indexView);

    if (options.focus) {
      var main = isTools ? document.getElementById('tools-main') : document.getElementById('main');
      if (main) {
        try { main.focus({ preventScroll: true }); } catch (error) { main.focus(); }
      }
    }

    if (!changed && !options.forceScroll) return;

    if (options.hash && options.hash.length > 1) {
      var targetId = options.hash.slice(1);
      var target = document.getElementById(targetId);
      if (target) {
        window.requestAnimationFrame(function () {
          target.scrollIntoView({ block: 'start', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        });
        return;
      }
    }
    if (typeof options.scrollY === 'number') window.scrollTo(0, Math.max(0, options.scrollY));
    else window.scrollTo(0, 0);
  }

  function navigateTo(view, url, options) {
    options = options || {};
    if (view === currentView) {
      var sameHash = '';
      try { sameHash = new URL(url, window.location.href).hash; } catch (error) { sameHash = ''; }
      if (view === 'index' && sameHash && sameHash.length > 1) {
        var sameTarget = document.getElementById(sameHash.slice(1));
        if (sameTarget) {
          window.history.replaceState({ view: 'index' }, '', url);
          sameTarget.scrollIntoView({ block: 'start', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
          return;
        }
      }
      window.scrollTo(0, 0);
      return;
    }

    if (currentView === 'index') {
      indexScroll = window.scrollY;
      var previous = window.history.state || {};
      previous.view = 'index';
      previous.scrollY = indexScroll;
      try { window.history.replaceState(previous, '', window.location.href); } catch (error) { /* file:// 等环境无状态权限时忽略 */ }
    }

    var hash = '';
    try { hash = new URL(url, window.location.href).hash; } catch (error) { hash = ''; }
    var state = { view: view };
    try {
      window.history.pushState(state, '', url);
    } catch (error) {
      // file:// 下 Chrome 只允许同文档的 hash 路由：退回 index.html#tools / index.html#play，声音照样不断
      try {
        window.history.pushState(state, '', window.location.pathname + window.location.search + (view === 'tools' ? '#tools' : hash));
      } catch (fallbackError) {
        // 极少数环境禁用 History API 时仍然切换视图，只是地址栏不变
      }
    }

    showView(view, {
      hash: view === 'index' ? hash : '',
      scrollY: view === 'index' ? indexScroll : 0,
      focus: options.focus !== false,
      forceScroll: true
    });
  }

  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!link) return;
    if (link.target && link.target !== '_self') return;
    if (link.hasAttribute('download')) return;
    var href = link.getAttribute('href');
    if (!href || href.charAt(0) === '#') return;

    var url;
    var directory;
    try {
      url = new URL(link.href, window.location.href);
      directory = new URL('.', window.location.href).pathname;
    } catch (error) {
      return;
    }
    if (url.origin !== window.location.origin) return;
    if (url.pathname.indexOf(directory) !== 0) return;

    var rest;
    try { rest = decodeURIComponent(url.pathname.slice(directory.length)); } catch (error) { return; }
    var targetView = '';
    if (rest === '' || rest === 'index.html') targetView = 'index';
    else if (rest === '实用工具.html') targetView = 'tools';
    if (!targetView) return;

    event.preventDefault();
    navigateTo(targetView, url.pathname + url.search + url.hash, { focus: true });
  });

  window.addEventListener('popstate', function () {
    var view = viewFromLocation();
    var state = window.history.state || {};
    if (view !== currentView) {
      showView(view, {
        hash: window.location.hash,
        scrollY: typeof state.scrollY === 'number' ? state.scrollY : indexScroll,
        focus: false,
        forceScroll: true
      });
    }
  });

  // 首次渲染：把当前历史记录标记为视图状态，并处理 index.html#tools / #play 等直达地址。
  var initialView = viewFromLocation();
  var initialState = window.history.state || {};
  initialState.view = initialView;
  try { window.history.replaceState(initialState, '', window.location.href); } catch (error) { /* 忽略 */ }
  showView(initialView, {
    hash: initialView === 'index' ? window.location.hash : '',
    focus: false,
    forceScroll: true
  });
})();
