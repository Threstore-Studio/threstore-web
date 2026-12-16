// Threstore Store — 交互脚本（ES5，兼容 IE11 / Windows 7）
(function () {
  'use strict';

  // ---- IE11 polyfills ----
  if (typeof window.CustomEvent !== 'function') {
    window.CustomEvent = function (event, params) {
      params = params || { bubbles: false, cancelable: false, detail: undefined };
      var evt = document.createEvent('CustomEvent');
      evt.initCustomEvent(event, params.bubbles, params.cancelable, params.detail);
      return evt;
    };
    window.CustomEvent.prototype = window.Event.prototype;
  }
  if (!window.Promise) {
    // 极简 Promise 实现（仅覆盖 then/catch/resolve/reject，够本项目用）
    (function () {
      function Promise(fn) {
        var self = this;
        this._state = 'pending';
        this._value = undefined;
        this._handlers = [];
        function settle(state, value) {
          if (self._state !== 'pending') return;
          self._state = state;
          self._value = value;
          for (var i = 0; i < self._handlers.length; i++) self._handlers[i]();
          self._handlers = [];
        }
        this._resolve = function (v) { settle('fulfilled', v); };
        this._reject = function (e) { settle('rejected', e); };
        try { fn(this._resolve, this._reject); } catch (err) { this._reject(err); }
      }
      Promise.prototype.then = function (onFulfilled, onRejected) {
        var self = this;
        return new Promise(function (resolve, reject) {
          function run() {
            setTimeout(function () {
              try {
                if (self._state === 'fulfilled') {
                  if (typeof onFulfilled === 'function') resolve(onFulfilled(self._value));
                  else resolve(self._value);
                } else if (self._state === 'rejected') {
                  if (typeof onRejected === 'function') resolve(onRejected(self._value));
                  else reject(self._value);
                }
              } catch (err) { reject(err); }
            }, 0);
          }
          if (self._state === 'pending') self._handlers.push(run);
          else run();
        });
      };
      Promise.prototype['catch'] = function (onRejected) { return this.then(null, onRejected); };
      Promise.resolve = function (v) { return new Promise(function (res) { res(v); }); };
      Promise.reject = function (e) { return new Promise(function (res, rej) { rej(e); }); };
      window.Promise = Promise;
    })();
  }
  if (!String.prototype.trim) {
    String.prototype.trim = function () { return this.replace(/^[\s\uFEFF\xA0]+|[\s\uFEFF\xA0]+$/g, ''); };
  }
  if (!Element.prototype.closest) {
    Element.prototype.closest = function (selector) {
      var el = this;
      while (el && el.nodeType === 1) {
        if (matches(el, selector)) return el;
        el = el.parentNode;
      }
      return null;
    };
  }
  if (!Element.prototype.remove) {
    Element.prototype.remove = function () {
      if (this.parentNode) this.parentNode.removeChild(this);
    };
  }
  function matches(el, selector) {
    if (el.matches) return el.matches(selector);
    if (el.msMatchesSelector) return el.msMatchesSelector(selector);
    if (el.webkitMatchesSelector) return el.webkitMatchesSelector(selector);
    return false;
  }
  if (!Array.prototype.forEach) {
    Array.prototype.forEach = function (cb, thisArg) {
      for (var i = 0; i < this.length; i++) cb.call(thisArg, this[i], i, this);
    };
  }
  // XHR 封装（IE 用 ActiveXObject 兜底）
  function xhrJson(method, url, data, headers, cb) {
    var xhr = window.XMLHttpRequest ? new XMLHttpRequest() : new ActiveXObject('Microsoft.XMLHTTP');
    xhr.open(method, url, true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      var status = 0;
      try { status = xhr.status; } catch (e) { status = 0; }
      var raw = '';
      try { raw = xhr.responseText; } catch (e) { raw = ''; }
      var body = null;
      if (raw) {
        try { body = JSON.parse(raw); } catch (e) { body = null; }
      }
      cb(null, status, body, raw);
    };
    var key;
    if (headers) for (key in headers) {
      if (headers.hasOwnProperty(key)) xhr.setRequestHeader(key, headers[key]);
    }
    try { xhr.send(data || null); } catch (e) { cb(e, 0, null, ''); }
  }
  // CSRF 令牌：before_request 会对所有 POST 校验，AJAX 需带上 X-CSRF-Token 头
  function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') : '';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------------- 轮播 ----------------
  function initCarousels() {
    var carousels = document.querySelectorAll('.carousel');
    for (var ci = 0; ci < carousels.length; ci++) {
      (function (carousel) {
        var track = carousel.querySelector('.carousel_track');
        var pages = carousel.querySelectorAll('.carousel_page');
        var prev = carousel.querySelector('.arrow.left');
        var next = carousel.querySelector('.arrow.right');
        var dots = carousel.querySelectorAll('.carousel_dots span');
        if (!track || !pages.length) return;

        var index = 0;
        var autoplay = parseInt(carousel.getAttribute('data-autoplay') || '6000', 10);
        var timer = null;

        function goTo(n) {
          index = (n + pages.length) % pages.length;
          track.style.transform = 'translateX(' + (-index * 100) + '%)';
          for (var i = 0; i < dots.length; i++) {
            if (i === index) dots[i].className = 'active';
            else dots[i].className = '';
          }
        }
        function play() { timer = setInterval(function () { goTo(index + 1); }, autoplay); }
        function stop() { if (timer) { clearInterval(timer); timer = null; } }

        if (prev) prev.addEventListener('click', function () { goTo(index - 1); });
        if (next) next.addEventListener('click', function () { goTo(index + 1); });
        for (var d = 0; d < dots.length; d++) {
          (function (i) { dots[i].addEventListener('click', function () { goTo(i); }); })(d);
        }

        goTo(0);
        if (autoplay) {
          play();
          carousel.addEventListener('mouseenter', stop);
          carousel.addEventListener('mouseleave', play);
        }
      })(carousels[ci]);
    }
  }

  // ---------------- 下拉菜单 ----------------
  function closeDropdowns() {
    var opens = document.querySelectorAll('.dropdown.open');
    for (var i = 0; i < opens.length; i++) {
      opens[i].className = opens[i].className.replace(/\bopen\b/g, '');
    }
  }
  function initDropdowns() {
    var dds = document.querySelectorAll('.dropdown');
    for (var i = 0; i < dds.length; i++) {
      (function (dd) {
        var trigger = dd.querySelector('.dropdown_trigger');
        var menu = dd.querySelector('.dropdown_menu');
        if (!trigger || !menu) return;
        trigger.addEventListener('click', function (e) {
          if (e && e.stopPropagation) e.stopPropagation();
          var wasOpen = dd.className.indexOf('open') !== -1;
          closeDropdowns();
          if (!wasOpen) dd.className += ' open';
        });
      })(dds[i]);
    }
    document.addEventListener('click', closeDropdowns);
  }

  // ---------------- 悬停预览浮层 ----------------
  function positionHover(el) {
    var tip = document.getElementById('global_hover');
    if (!tip || tip.style.display === 'none') return;
    var rect = el.getBoundingClientRect();
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var left = rect.right + 10, top = rect.top;
    if (left + w > window.innerWidth - 8) left = rect.left - w - 10;
    if (top + h > window.innerHeight - 8) top = window.innerHeight - h - 8;
    if (top < 8) top = 8;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }
  function initHoverCards() {
    var tip = document.getElementById('global_hover');
    if (!tip) return;
    var body = tip.querySelector('.hover_body');
    var els = document.querySelectorAll('[data-hover]');
    for (var i = 0; i < els.length; i++) {
      (function (el) {
        el.addEventListener('mouseenter', function () {
          var src = document.getElementById('hover_' + el.getAttribute('data-hover'));
          if (!src) return;
          body.innerHTML = src.innerHTML;
          tip.style.display = 'block';
          positionHover(el);
        });
        el.addEventListener('mousemove', function () { positionHover(el); });
        el.addEventListener('mouseleave', function () { tip.style.display = 'none'; });
      })(els[i]);
    }
  }

  // ---------------- 标签页切换 ----------------
  function initTabs() {
    var btns = document.querySelectorAll('.home_tab[data-tab]');
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var all = document.querySelectorAll('.home_tab');
          for (var a = 0; a < all.length; a++) all[a].className = all[a].className.replace(/\bactive\b/g, '');
          var contents = document.querySelectorAll('.tab_content');
          for (var c = 0; c < contents.length; c++) contents[c].className = contents[c].className.replace(/\bactive\b/g, '');
          btn.className += ' active';
          var target = document.getElementById('tab_' + btn.getAttribute('data-tab'));
          if (target) target.className += ' active';
        });
      })(btns[i]);
    }
  }

  // ---------------- 标签页悬停预览 ----------------
  function initTabPreview() {
    var preview = document.getElementById('tab_preview');
    if (!preview) return;
    var nameEl = preview.querySelector('.preview_name');
    var reviewEl = preview.querySelector('.preview_review_text');
    var tagsEl = preview.querySelector('.preview_tags');
    var shotsEl = preview.querySelector('.preview_shots');

    var items = document.querySelectorAll('.tab_item[data-preview]');
    for (var i = 0; i < items.length; i++) {
      (function (item) {
        var data = item.querySelector('.preview_data');
        item.addEventListener('mouseenter', function () {
          if (!data) return;
          if (nameEl) nameEl.textContent = data.getAttribute('data-name') || '';
          if (reviewEl) {
            var cls = data.getAttribute('data-review-class') || 'none';
            reviewEl.textContent = data.getAttribute('data-review') || '';
            reviewEl.className = 'preview_review_text review_' + cls;
          }
          if (tagsEl) {
            var tags = (data.getAttribute('data-tags') || '').split(',').filter(Boolean);
            tagsEl.innerHTML = tags.map(function (t) { return '<span>' + escapeHtml(t) + '</span>'; }).join('');
          }
          if (shotsEl) {
            var shots = (data.getAttribute('data-shots') || '').split(',').filter(Boolean);
            shotsEl.innerHTML = shots.map(function (u) { return '<img src="' + escapeHtml(u) + '" alt="">'; }).join('');
          }
        });
      })(items[i]);
    }
  }

  // ---------------- 愿望单 ----------------
  function initWishlist() {
    var btns = document.querySelectorAll('.wish_toggle[data-gid]');
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var gid = btn.getAttribute('data-gid');
          xhrJson('POST', '/api/wishlist/' + gid, 'csrf=' + encodeURIComponent(csrfToken()),
            { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': csrfToken() },
            function (err, status, data) {
              if (err) return;
              if (status === 401) { window.location = '/login'; return; }
              if (!data) return;
              if (data.active) btn.className = btn.className + (btn.className.indexOf('active') === -1 ? ' active' : '');
              else btn.className = btn.className.replace(/\bactive\b/g, '');
              var on = btn.querySelector('.on');
              var off = btn.querySelector('.off');
              if (on) on.style.display = data.active ? '' : 'none';
              if (off) off.style.display = data.active ? 'none' : '';
            });
        });
      })(btns[i]);
    }
  }

  // ---------------- 评测投票 ----------------
  function initVoting() {
    var btns = document.querySelectorAll('.vote_btn[data-rid]');
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var rid = btn.getAttribute('data-rid');
          var kind = btn.getAttribute('data-kind');
          xhrJson('POST', '/api/review/' + rid + '/vote', 'kind=' + encodeURIComponent(kind),
            { 'Content-Type': 'application/x-www-form-urlencoded', 'X-CSRF-Token': csrfToken(), 'X-Requested-With': 'XMLHttpRequest' },
            function (err, status, data) {
              if (err) return;
              if (status === 401) { window.location = '/login'; return; }
              if (!data) return;
              if (data.active) { if (btn.className.indexOf('active') === -1) btn.className += ' active'; }
              else btn.className = btn.className.replace(/\bactive\b/g, '');
              btn.textContent = (kind === 'helpful' ? '有价值' : '搞笑') + '(' + data.count + ')';
            });
        });
      })(btns[i]);
    }
  }

  // ---------------- 搜索建议 ----------------
  function initSearchSuggestions() {
    var input = document.getElementById('store_nav_search_term');
    var box = document.getElementById('search_suggestions');
    if (!input || !box) return;
    var timer;
    if (input.addEventListener) {
      input.addEventListener('input', function () {
        clearTimeout(timer);
        var term = input.value.trim();
        if (!term) { box.style.display = 'none'; box.innerHTML = ''; return; }
        timer = setTimeout(function () {
          xhrJson('GET', '/api/suggest?term=' + encodeURIComponent(term), null, {}, function (err, status, items) {
            if (err || !items) return;
            var html = '';
            for (var i = 0; i < items.length; i++) {
              var g = items[i];
              html += '<a href="' + escapeHtml(g.url) + '"><img src="' + escapeHtml(g.img) + '" alt="">' +
                '<span>' + escapeHtml(g.name) + '</span><i style="margin-left:auto;color:#8f98a0;font-style:normal;font-size:12px">' +
                escapeHtml(g.price) + '</i></a>';
            }
            box.innerHTML = html;
            box.style.display = items.length ? 'block' : 'none';
          });
        }, 150);
      });
    } else if (input.attachEvent) {
      input.attachEvent('onpropertychange', function () {
        if (window.event && window.event.propertyName === 'value') {
          clearTimeout(timer);
          var term = input.value.trim();
          if (!term) { box.style.display = 'none'; box.innerHTML = ''; return; }
          timer = setTimeout(function () {
            xhrJson('GET', '/api/suggest?term=' + encodeURIComponent(term), null, {}, function (err, status, items) {
              if (err || !items) return;
              var html = '';
              for (var i = 0; i < items.length; i++) {
                var g = items[i];
                html += '<a href="' + escapeHtml(g.url) + '"><img src="' + escapeHtml(g.img) + '" alt="">' +
                  '<span>' + escapeHtml(g.name) + '</span></a>';
              }
              box.innerHTML = html;
              box.style.display = items.length ? 'block' : 'none';
            });
          }, 150);
        }
      });
    }
    document.addEventListener('click', function (e) {
      var target = e.target || e.srcElement;
      if (box.style.display === 'block' && !containsNode(box, target) && target !== input) {
        box.style.display = 'none';
      }
    });
  }
  function containsNode(parent, node) {
    if (parent.contains) return parent.contains(node);
    while (node) {
      if (node === parent) return true;
      node = node.parentNode;
    }
    return false;
  }

  // ---------------- 主轮播缩略图切换 ----------------
  function initMainImageSwap() {
    var main = document.querySelector('.main_cluster .cluster_main img');
    if (!main) return;
    var thumbs = document.querySelectorAll('.main_cluster .screenshot');
    for (var i = 0; i < thumbs.length; i++) {
      (function (thumb) {
        var img = thumb.querySelector('img');
        thumb.addEventListener('mouseenter', function () {
          var swap = img && img.getAttribute('data-swap');
          if (swap) main.src = swap;
        });
      })(thumbs[i]);
    }
  }

  // ---------------- 提示消息关闭 ----------------
  function initFlash() {
    var btns = document.querySelectorAll('.flash_close');
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var f = btn.closest('.flash');
          if (f) f.remove();
        });
      })(btns[i]);
    }
  }

  // 安装按钮：尝试拉起 threstore:// 客户端，未成功则下载客户端
  function initInstallButtons() {
    var btn = document.getElementById('client_install_btn');
    if (!btn) return;
    var fallback = btn.getAttribute('href') || '/client/download';
    btn.addEventListener('click', function (ev) {
      if (ev && ev.preventDefault) ev.preventDefault();
      var appid = btn.getAttribute('data-appid') || '';
      var timer = setTimeout(function () { window.location.href = fallback; }, 3000);
      function launched() { clearTimeout(timer); }
      if (window.addEventListener) {
        window.addEventListener('blur', launched);
      } else if (window.attachEvent) {
        window.attachEvent('onblur', launched);
      }
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) launched();
      });
      try {
        window.location.href = 'threstore://install/' + encodeURIComponent(appid);
      } catch (err) {
        launched();
        window.location.href = fallback;
      }
    });
  }

  // 客户端内嵌商店：直接调用本机客户端下载或开始游戏
  function initClientInstall() {
    var btns = document.querySelectorAll('[data-client-install]');
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        var appid = btn.getAttribute('data-client-install');
        var port = btn.getAttribute('data-client-port');
        if (!appid || !port) return;
        var base = 'http://127.0.0.1:' + port;
        var action = 'install';

        function refreshStatus() {
          xhrJson('GET', base + '/api/state', null, {}, function (err, status, state) {
            if (err || !state) return;
            var game = null;
            var games = state.games || [];
            for (var g = 0; g < games.length; g++) {
              if (String(games[g].appid) === String(appid)) game = games[g];
            }
            if (!game) return;
            if (game.status === 'running') { action = 'stop'; btn.textContent = '退出游戏'; }
            else if (game.status === 'installed') { action = 'play'; btn.textContent = '开始游戏'; }
            else if (game.status === 'update' || game.status === 'corrupt') { action = 'install'; btn.textContent = '更新'; }
            else if (game.status === 'downloading' || game.status === 'queued' || game.status === 'extracting') { action = 'pause'; btn.textContent = '暂停下载'; }
            else if (game.status === 'paused') { action = 'resume'; btn.textContent = '继续下载'; }
            else { action = 'install'; btn.textContent = '下载到客户端'; }
          });
        }

        btn.addEventListener('click', function () {
          btn.disabled = true;
          btn.textContent = action === 'play' ? '正在启动…' :
            (action === 'stop' ? '正在退出…' : '正在通知客户端…');
          xhrJson('POST', base + '/api/apps/' + encodeURIComponent(appid) + '/' + action, '{}',
            { 'Content-Type': 'application/json' },
            function (err, status, data) {
              btn.textContent = data && data.ok
                ? (action === 'play' ? '已启动' : (action === 'stop' ? '已退出' : '已加入下载队列'))
                : ((data && data.error) || '客户端没有响应');
              setTimeout(function () {
                btn.disabled = false;
                refreshStatus();
              }, 3000);
            });
        });

        refreshStatus();
      })(btns[i]);
    }
  }

  function initChat() {
    var app = document.getElementById('chat_page');
    if (!app) return;
    var threadBox = app.querySelector('[data-chat-thread]');
    var tabsBar = document.getElementById('chat_tabs');
    var filterInput = document.getElementById('chat_filter');
    var tabs = [];
    var activeId = Number(app.getAttribute('data-with')) || 0;
    var activeGroup = Number(app.getAttribute('data-group')) || 0;
    var friendNames = {};
    var groupNames = {};
    var polling = false;

    function friendById(chat, id) {
      if (!chat || !chat.friends) return null;
      for (var i = 0; i < chat.friends.length; i++) {
        if (Number(chat.friends[i].id) === Number(id)) return chat.friends[i];
      }
      return null;
    }

    function avatarHtml(friend) {
      var cls = 'avwrap';
      var style = '';
      if (friend && friend.frame_css) cls += ' f_' + friend.frame_css;
      if (friend && friend.frame_color) style = ' style="box-shadow:0 0 0 2px ' + friend.frame_color + ';"';
      return '<span class="' + cls + '"' + style + '><img src="/avatar/' + (friend ? friend.id : 0) + '.svg" alt=""></span>';
    }

    function composeHtml(attr) {
      return '<form class="chat_compose" data-chat-send ' + (attr || '') + '>' +
        '<div class="chat_compose_box">' +
          '<textarea name="body" rows="1" maxlength="500" placeholder="输入消息…" autocomplete="off" required></textarea>' +
          '<div class="chat_compose_bar">' +
            '<span class="chat_compose_hint">Enter 发送 · Shift + Enter 换行</span>' +
            '<span class="chat_counter">0/500</span>' +
            '<button type="submit">发送</button>' +
          '</div>' +
        '</div></form>';
    }

    function backBtnHtml() {
      return '<button type="button" class="chat_back" data-chat-back aria-label="返回会话列表">' +
        '<svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">' +
        '<path d="M10 2.5 4.5 8 10 13.5l1.1-1.1L6.7 8l4.4-4.4z" fill="currentColor"/></svg></button>';
    }

    function blankHtml() {
      var tpl = document.getElementById('chat_blank_tpl');
      if (tpl) return tpl.innerHTML;
      return '<div class="chat_blank"><strong>选择一位好友或群聊开始聊天</strong>' +
        '<span>左侧好友列表按「游戏中 / 在线 / 离线」分组。点击顶部 「＋」 可以创建群聊。</span></div>';
    }

    function messagesHtml(messages) {
      if (!messages || !messages.length) return '<p class="chat_none chat_log_empty">还没有消息。打个招呼吧。</p>';
      var html = '';
      for (var i = 0; i < messages.length; i++) {
        var m = messages[i];
        html += '<article class="chat_msg' + (m.mine ? ' mine' : '') + '"><div class="chat_bubble"><p>' +
          escapeHtml(m.body) + '</p></div><time>' + escapeHtml(m.at) + '</time></article>';
      }
      return html;
    }

    function renderTabs() {
      if (!tabsBar) return;
      var html = '';
      for (var i = 0; i < tabs.length; i++) {
        var t = tabs[i];
        var on = (t.kind === 'group' ? Number(t.id) === activeGroup : Number(t.id) === activeId);
        html += '<span class="chat_tab' + (on ? ' on' : '') + '">' +
          '<b data-tab="' + t.id + '" data-kind="' + (t.kind || 'friend') + '">' + escapeHtml(t.name) + '</b>' +
          '<button type="button" class="chat_tab_x" data-close="' + t.id + '" data-kind="' + (t.kind || 'friend') + '" title="关闭">×</button></span>';
      }
      tabsBar.innerHTML = html;
      tabsBar.style.display = tabs.length ? '' : 'none';
    }

    function markActive(id) {
      var rows = app.querySelectorAll('.chat_person[data-friend]');
      for (var i = 0; i < rows.length; i++) {
        var on = Number(rows[i].getAttribute('data-friend')) === Number(id);
        rows[i].className = 'chat_person' + (on ? ' on' : '');
        if (on) {
          var badge = rows[i].querySelector('.chat_badge');
          if (badge) { badge.style.display = 'none'; badge.textContent = ''; }
        }
      }
      var groupRows = app.querySelectorAll('.chat_person[data-group]');
      for (var j = 0; j < groupRows.length; j++) {
        groupRows[j].className = 'chat_person chat_group_row';
      }
      app.setAttribute('data-with', id || '');
      app.setAttribute('data-group', '');
    }

    function markActiveGroup(id) {
      var rows = app.querySelectorAll('.chat_person[data-friend]');
      for (var i = 0; i < rows.length; i++) {
        rows[i].className = 'chat_person';
      }
      var groupRows = app.querySelectorAll('.chat_person[data-group]');
      for (var j = 0; j < groupRows.length; j++) {
        var on = Number(groupRows[j].getAttribute('data-group')) === Number(id);
        groupRows[j].className = 'chat_person chat_group_row' + (on ? ' on' : '');
      }
      app.setAttribute('data-with', '');
      app.setAttribute('data-group', id || '');
    }

    function scrollLog() {
      var log = threadBox.querySelector('[data-chat-log]');
      if (log) log.scrollTop = log.scrollHeight;
    }

    function paintThread(friend, messages) {
      friend = friend || {};
      var statusCls = friend.playing ? 'play' : (friend.online ? 'on' : '');
      threadBox.innerHTML =
        '<header>' + backBtnHtml() +
          '<span class="chat_person_av">' + avatarHtml(friend) +
          '<span class="chat_dot' + (statusCls ? ' ' + statusCls : '') + '"></span></span>' +
          '<div class="chat_thread_who"><b>' + escapeHtml(friend.nickname || '') + '</b>' +
          '<i class="' + statusCls + '">' + escapeHtml(friend.status_text || '') + '</i></div>' +
          '<a class="chat_profile_link" href="/profile/' + encodeURIComponent(friend.username || '') + '">查看资料</a>' +
        '</header>' +
        '<div class="chat_log" data-chat-log>' + messagesHtml(messages) + '</div>' +
        '<p class="chat_error" data-chat-send-error></p>' +
        composeHtml('data-uid="' + friend.id + '"');
      var logEl = threadBox.querySelector('[data-chat-log]');
      if (logEl) logEl.setAttribute('data-sig', JSON.stringify(messages || []));
      bindCompose(threadBox.querySelector('[data-chat-send]'));
      scrollLog();
    }

    function updateSidebar(chat) {
      if (!chat) return;
      if (chat.friends) {
        for (var i = 0; i < chat.friends.length; i++) {
          var f = chat.friends[i];
          var row = app.querySelector('.chat_person[data-friend="' + f.id + '"]');
          if (!row) continue;
          var label = row.querySelector('.chat_who i');
          if (label) {
            label.textContent = f.status_text || '';
            label.className = f.playing ? 'play' : (f.online ? 'on' : '');
          }
          var badge = row.querySelector('.chat_badge');
          if (badge) {
            if (f.unread) { badge.style.display = ''; badge.textContent = f.unread > 99 ? '99+' : f.unread; }
            else { badge.style.display = 'none'; badge.textContent = ''; }
          }
          if (row.getAttribute) row.setAttribute('title', f.status_text || '');
          var timeEl = row.querySelector('.chat_who_top time');
          if (timeEl && f.last_time) timeEl.textContent = f.last_time;
          var prevEl = row.querySelector('.chat_preview');
          if (prevEl && typeof f.last_body !== 'undefined') {
            prevEl.textContent = (f.last_mine ? '我：' : '') + (f.last_body || '');
          }
        }
      }
      if (chat.groups) {
        for (var j = 0; j < chat.groups.length; j++) {
          var grp = chat.groups[j];
          var grow = app.querySelector('.chat_person[data-group="' + grp.id + '"]');
          if (!grow) continue;
          var info = grow.querySelector('.chat_who i');
          if (info) info.textContent = grp.member_count + ' 位成员';
        }
      }
    }

    function fetchThread(id) {
      xhrJson('GET', '/chat/thread/' + id, null, { 'X-Requested-With': 'XMLHttpRequest' }, function (err, status, data) {
        if (err || !data || !data.ok) return;
        friendNames[data.friend.id] = data.friend.nickname;
        updateSidebar(data.chat);
        if (Number(activeId) === Number(id)) paintThread(data.friend, data.messages);
      });
    }

    function openFriend(id, name) {
      id = Number(id) || 0;
      if (!id) return;
      if (name) friendNames[id] = name;
      var exists = false;
      for (var i = 0; i < tabs.length; i++) if (Number(tabs[i].id) === id && tabs[i].kind !== 'group') exists = true;
      if (!exists) tabs.push({ id: id, name: name || ('好友 ' + id), kind: 'friend' });
      activeId = id;
      activeGroup = 0;
      markActive(id);
      renderTabs();
      app.className = app.className.replace(/\s*thread_open/g, '') + ' thread_open';
      fetchThread(id);
    }

    function groupMessagesHtml(messages) {
      if (!messages || !messages.length) return '<p class="chat_none chat_log_empty">还没有消息。说点什么吧。</p>';
      var html = '';
      for (var i = 0; i < messages.length; i++) {
        var m = messages[i];
        var sender = m.mine ? '' : '<span class="chat_sender">' + escapeHtml(m.sender || '') + '</span>';
        html += '<article class="chat_msg' + (m.mine ? ' mine' : '') + '">' + sender +
          '<div class="chat_bubble"><p>' + escapeHtml(m.body) + '</p></div><time>' + escapeHtml(m.at) + '</time></article>';
      }
      return html;
    }

    function paintGroupThread(group, members, messages) {
      group = group || {};
      members = members || [];
      var uid = 0;
      var me = app.querySelector('.chat_me img');
      if (me && me.getAttribute('src')) {
        var mm = /\/avatar\/(\d+)\.svg/.exec(me.getAttribute('src') || '');
        if (mm) uid = Number(mm[1]);
      }
      var isOwner = Number(group.owner_id) === uid;
      var header =
        '<header>' + backBtnHtml() +
        '<span class="chat_group_icon big">#</span>' +
        '<div class="chat_thread_who"><b>' + escapeHtml(group.name || '') + '</b>' +
        '<i>' + members.length + ' 位成员</i></div>' +
        '<form method="post" action="/chat/group/' + group.id + '/leave" class="chat_group_leave">' +
        '<input type="hidden" name="csrf" value="' + csrfToken() + '">' +
        '<button type="submit" class="chat_leave_btn" onclick="return confirm(\'' + (isOwner ? '解散该群聊？' : '退出该群聊？') + '\');">' +
        (isOwner ? '解散群聊' : '退出群聊') + '</button></form></header>';
      threadBox.innerHTML = header +
        '<div class="chat_log" data-chat-log data-group-log>' + groupMessagesHtml(messages) + '</div>' +
        '<p class="chat_error" data-chat-send-error></p>' +
        composeHtml('data-group="' + group.id + '"');
      var logEl = threadBox.querySelector('[data-chat-log]');
      if (logEl) logEl.setAttribute('data-sig', JSON.stringify(messages || []));
      bindCompose(threadBox.querySelector('[data-chat-send]'));
      scrollLog();
    }

    function fetchGroup(id) {
      xhrJson('GET', '/chat/group/' + id, null, { 'X-Requested-With': 'XMLHttpRequest' }, function (err, status, data) {
        if (err || !data || !data.ok) return;
        updateSidebar(data.chat);
        if (Number(activeGroup) === Number(id)) paintGroupThread(data.group, data.members, data.messages);
      });
    }

    function openGroup(id, name) {
      id = Number(id) || 0;
      if (!id) return;
      if (name) groupNames[id] = name;
      var exists = false;
      for (var i = 0; i < tabs.length; i++) if (Number(tabs[i].id) === id && tabs[i].kind === 'group') exists = true;
      if (!exists) tabs.push({ id: id, name: name || ('群聊 ' + id), kind: 'group' });
      activeGroup = id;
      activeId = 0;
      markActiveGroup(id);
      renderTabs();
      app.className = app.className.replace(/\s*thread_open/g, '') + ' thread_open';
      fetchGroup(id);
    }

    function closeTab(id) {
      id = Number(id) || 0;
      var target = null;
      var left = [];
      for (var i = 0; i < tabs.length; i++) {
        if (Number(tabs[i].id) === id) target = tabs[i];
        else left.push(tabs[i]);
      }
      tabs = left;
      var wasGroup = target && target.kind === 'group';
      if ((wasGroup && Number(activeGroup) === id) || (!wasGroup && Number(activeId) === id)) {
        if (tabs.length) {
          var last = tabs[tabs.length - 1];
          if (last.kind === 'group') openGroup(last.id, last.name);
          else openFriend(last.id, last.name);
          return;
        }
        activeId = 0;
        activeGroup = 0;
        markActive(0);
        app.className = app.className.replace(/\s*thread_open/g, '');
        threadBox.innerHTML = blankHtml();
      }
      renderTabs();
    }

    function autoGrow(area) {
      if (!area) return;
      area.style.height = 'auto';
      area.style.height = Math.min(area.scrollHeight, 96) + 'px';
    }

    function submitMessage(form) {
      var uid = Number(form.getAttribute('data-uid')) || 0;
      var gid = Number(form.getAttribute('data-group')) || 0;
      var area = form.querySelector('textarea') || form.querySelector('input');
      var body = area ? area.value : '';
      var err = threadBox.querySelector('[data-chat-send-error]');
      if ((!uid && !gid) || !body.replace(/\s/g, '')) return;
      if (err) err.textContent = '';
      var data = 'csrf=' + encodeURIComponent(csrfToken()) + '&body=' + encodeURIComponent(body);
      var url = gid ? ('/chat/group/' + gid) : ('/chat/thread/' + uid);
      xhrJson('POST', url, data,
        { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': csrfToken() },
        function (xerr, status, resp) {
          if (xerr || !resp || !resp.ok) {
            if (err) err.textContent = (resp && resp.error) || '发送失败';
            return;
          }
          area.value = '';
          autoGrow(area);
          var counter = form.querySelector('.chat_counter');
          if (counter) counter.textContent = '0/500';
          if (gid) {
            var glog = threadBox.querySelector('[data-chat-log]');
            if (glog) {
              glog.innerHTML = groupMessagesHtml(resp.messages);
              glog.setAttribute('data-sig', JSON.stringify(resp.messages || []));
              glog.scrollTop = glog.scrollHeight;
            }
          } else {
            var friend = friendById(resp.chat, uid) || { id: uid, nickname: friendNames[uid] || '', username: '', status_text: '' };
            paintThread(friend, resp.messages);
          }
          updateSidebar(resp.chat);
        });
    }

    function bindCompose(form) {
      if (!form) return;
      var area = form.querySelector('textarea') || form.querySelector('input');
      var counter = form.querySelector('.chat_counter');
      if (area) {
        area.addEventListener('input', function () {
          autoGrow(this);
          if (counter) counter.textContent = (this.value || '').length + '/500';
        });
        area.addEventListener('keydown', function (ev) {
          var key = ev.key || ev.keyCode;
          var shift = ev.shiftKey || false;
          var ctrl = ev.ctrlKey || false;
          // 中文输入法组词时按回车不发送
          if (ev.isComposing || key === 'Process' || ev.keyCode === 229) return;
          if ((key === 'Enter' || key === 13) && !shift && !ctrl) {
            if (ev.preventDefault) ev.preventDefault();
            else ev.returnValue = false;
            submitMessage(form);
          }
        });
      }
      form.addEventListener('submit', function (ev) {
        if (ev.preventDefault) ev.preventDefault();
        else ev.returnValue = false;
        submitMessage(form);
      });
    }

    function poll() {
      if ((!activeId && !activeGroup) || polling) return;
      polling = true;
      var id = activeGroup || activeId;
      var isGroup = !!activeGroup;
      var url = isGroup ? ('/chat/group/poll?group=' + id) : ('/chat/poll?with=' + id);
      xhrJson('GET', url, null, { 'X-Requested-With': 'XMLHttpRequest' }, function (err, status, data) {
        polling = false;
        if (err || !data || !data.ok) return;
        updateSidebar(data.chat);
        if (isGroup ? (Number(activeGroup) !== Number(id)) : (Number(activeId) !== Number(id))) return;
        var log = threadBox.querySelector('[data-chat-log]');
        if (!log) return;
        var sig = JSON.stringify(data.messages || []);
        if (log.getAttribute('data-sig') === sig) return;
        var atBottom = log.scrollTop + log.clientHeight >= log.scrollHeight - 30;
        log.innerHTML = isGroup ? groupMessagesHtml(data.messages || []) : messagesHtml(data.messages || []);
        log.setAttribute('data-sig', sig);
        if (atBottom) log.scrollTop = log.scrollHeight;
      });
    }

    // 好友/群列表点击
    var list = app.querySelector('[data-chat-list]');
    if (list) {
      list.addEventListener('click', function (ev) {
        var node = ev.target || ev.srcElement;
        while (node && node !== list) {
          if (node.getAttribute && node.getAttribute('data-group')) {
            var gname = node.querySelector ? (node.querySelector('b') ? node.querySelector('b').textContent : '') : '';
            openGroup(node.getAttribute('data-group'), gname);
            return;
          }
          if (node.getAttribute && node.getAttribute('data-friend')) {
            var nameEl = node.querySelector ? node.querySelector('b') : null;
            openFriend(node.getAttribute('data-friend'), nameEl ? nameEl.textContent : '');
            return;
          }
          node = node.parentNode;
        }
      });
    }

    // 会话标签
    if (tabsBar) {
      tabsBar.addEventListener('click', function (ev) {
        var node = ev.target || ev.srcElement;
        while (node && node !== tabsBar) {
          if (node.getAttribute && node.getAttribute('data-close')) {
            closeTab(node.getAttribute('data-close'));
            return;
          }
          if (node.getAttribute && node.getAttribute('data-tab')) {
            var id = node.getAttribute('data-tab');
            var kind = node.getAttribute('data-kind') || 'friend';
            if (kind === 'group') {
              if (Number(activeGroup) !== Number(id)) openGroup(id, groupNames[id]);
            } else {
              if (Number(activeId) !== Number(id)) openFriend(id, friendNames[id]);
            }
            return;
          }
          node = node.parentNode;
        }
      });
    }

    // 搜索过滤：同时隐藏没有匹配项的分组
    function applyFilter(q, input) {
      q = (q || '').toLowerCase();
      var rows = app.querySelectorAll('.chat_person');
      for (var i = 0; i < rows.length; i++) {
        var text = rows[i].getAttribute('data-name') || '';
        rows[i].style.display = (!q || text.indexOf(q) !== -1) ? '' : 'none';
      }
      var shown = 0;
      var groups = app.querySelectorAll('.chat_group');
      for (var g = 0; g < groups.length; g++) {
        var visible = 0;
        var items = groups[g].querySelectorAll('.chat_person');
        for (var k = 0; k < items.length; k++) {
          if (items[k].style.display !== 'none') visible++;
        }
        groups[g].style.display = visible ? '' : 'none';
        shown += visible;
      }
      var empty = document.getElementById('chat_search_none');
      if (empty) empty.hidden = !(q && shown === 0);
      if (input) input.setAttribute('aria-label', '搜索好友或群聊');
    }

    if (filterInput) {
      if (filterInput.addEventListener) {
        filterInput.addEventListener('input', function () {
          applyFilter(this.value, this);
        });
      }
    }

    // 初始会话
    if (activeGroup) {
      var gRow = app.querySelector('.chat_person[data-group="' + activeGroup + '"]');
      var gName = gRow ? (gRow.querySelector('b') ? gRow.querySelector('b').textContent : '') : '';
      tabs.push({ id: activeGroup, name: gName || ('群聊 ' + activeGroup), kind: 'group' });
      groupNames[activeGroup] = gName;
      renderTabs();
      markActiveGroup(activeGroup);
    } else if (activeId) {
      var initialName = threadBox.querySelector('header b');
      var row = app.querySelector('.chat_person[data-friend="' + activeId + '"]');
      var rowName = row ? row.querySelector('b') : null;
      var name = initialName ? initialName.textContent : (rowName ? rowName.textContent : ('好友 ' + activeId));
      tabs.push({ id: activeId, name: name, kind: 'friend' });
      friendNames[activeId] = name;
      renderTabs();
      markActive(activeId);
    }
    if (activeGroup || activeId) {
      if (app.className.indexOf('thread_open') === -1) app.className += ' thread_open';
    }

    // 会话区点击：返回好友列表（小屏）/ 最近消息快捷入口
    threadBox.addEventListener('click', function (ev) {
      var node = ev.target || ev.srcElement;
      while (node && node !== threadBox) {
        if (node.getAttribute && node.getAttribute('data-chat-back') !== null) {
          app.className = app.className.replace(/\s*thread_open/g, '');
          return;
        }
        var cls = (node.className || '') + '';
        if (node.getAttribute && node.getAttribute('data-friend') && cls.indexOf('chat_recent_item') !== -1) {
          var nb = node.querySelector ? node.querySelector('b') : null;
          openFriend(node.getAttribute('data-friend'), nb ? nb.textContent : '');
          return;
        }
        node = node.parentNode;
      }
    });

    // 创建群聊弹窗
    var groupBtn = document.getElementById('chat_group_create_btn');
    var groupModal = document.getElementById('chat_group_modal');
    if (groupBtn && groupModal) {
      groupBtn.addEventListener('click', function () { groupModal.hidden = false; });
      var cancelBtn = document.getElementById('chat_group_cancel');
      if (cancelBtn) cancelBtn.addEventListener('click', function () { groupModal.hidden = true; });
      groupModal.addEventListener('click', function (ev) {
        var target = ev.target || ev.srcElement;
        if (target === groupModal) groupModal.hidden = true;
      });
      var groupForm = document.getElementById('chat_group_form');
      if (groupForm) {
        groupForm.addEventListener('submit', function (ev) {
          var nameInput = groupForm.querySelector('[name="name"]');
          if (!nameInput || !nameInput.value.replace(/\s/g, '')) {
            if (ev.preventDefault) ev.preventDefault();
            else ev.returnValue = false;
            return;
          }
        });
      }
    }
    bindCompose(threadBox.querySelector('[data-chat-send]'));
    scrollLog();
    setInterval(poll, 5000);
  }

  // ---------------- 游戏页宣传图轮播（Steam 式） ----------------
  function initGalleryCarousel() {
    var root = document.getElementById('app_gallery_carousel');
    if (!root) return;
    var main = document.getElementById('gallery_main_img');
    var counter = document.getElementById('gallery_counter');
    var thumbs = root.querySelectorAll('.gallery_thumb');
    if (!main || !thumbs.length) return;
    var idx = 0;
    var timer = null;
    var INTERVAL = 5000;

    function srcOf(thumb) {
      return thumb.getAttribute('data-src') || '';
    }
    function go(i) {
      idx = (i + thumbs.length) % thumbs.length;
      var t = thumbs[idx];
      main.src = srcOf(t);
      for (var k = 0; k < thumbs.length; k++) {
        thumbs[k].className = 'gallery_thumb' + (k === idx ? ' on' : '');
      }
      if (counter) counter.textContent = (idx + 1) + ' / ' + thumbs.length;
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function play() { stop(); timer = setInterval(function () { go(idx + 1); }, INTERVAL); }

    var prev = document.getElementById('gallery_prev');
    var next = document.getElementById('gallery_next');
    if (prev) prev.addEventListener('click', function () { go(idx - 1); play(); });
    if (next) next.addEventListener('click', function () { go(idx + 1); play(); });
    for (var i = 0; i < thumbs.length; i++) {
      (function (thumb, n) {
        thumb.addEventListener('click', function () { go(n); play(); });
      })(thumbs[i], i);
    }
    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', play);
    go(0);
    play();
  }

  // ---------------- details/summary polyfill（IE11） ----------------
  function initDetails() {
    // 原生支持（Chrome/Firefox/Edge）时不处理
    var probe = document.createElement('details');
    if (typeof probe.open !== 'undefined') return;
    var details = document.querySelectorAll('details.inline_details');
    for (var i = 0; i < details.length; i++) {
      (function (det) {
        var summary = det.querySelector('summary');
        if (!summary) return;
        det.className += ' ie_details';
        summary.addEventListener('click', function (ev) {
          if (ev && ev.preventDefault) ev.preventDefault();
          var isOpen = det.className.indexOf('open') !== -1;
          if (isOpen) det.className = det.className.replace(/\bopen\b/g, '');
          else det.className += ' open';
        });
      })(details[i]);
    }
  }

  function domReady(fn) {
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      setTimeout(fn, 0);
    } else if (document.addEventListener) {
      document.addEventListener('DOMContentLoaded', fn);
    } else if (document.attachEvent) {
      document.attachEvent('onreadystatechange', function () {
        if (document.readyState === 'complete') fn();
      });
    }
  }


  // ---- 联动中心：通知铃铛 + 收件箱 + 下载进度（ES5） ----
  function initInbox() {
    var bell = document.getElementById('inbox_bell');
    var panel = document.getElementById('inbox_panel');
    var list = document.getElementById('inbox_list');
    var badge = document.getElementById('inbox_badge');
    var readall = document.getElementById('inbox_readall');
    if (!bell || !panel) return;
    var tab = 'events';
    var data = { items: [], counts: {}, unread: 0 };
    var downloadItems = [];
    var kindLabels = {
      message: '私信', friend: '好友', achievement: '成就', download: '下载', cloud: '云存档', system: '系统'
    };
    var kindIcons = {
      message: '\u2709', friend: '+', achievement: '\u2605', download: '\u2193', cloud: '\u2601', system: '!'
    };

    function xhr(method, url, body, cb) {
      var x = window.XMLHttpRequest ? new XMLHttpRequest() : new ActiveXObject('Microsoft.XMLHTTP');
      if (!x) return;
      x.open(method, url, true);
      var tokenEl = document.querySelector('meta[name="csrf-token"]');
      if (method === 'POST') {
        x.setRequestHeader('Content-Type', 'application/json');
        if (tokenEl) x.setRequestHeader('X-CSRF-Token', tokenEl.getAttribute('content'));
      }
      x.onreadystatechange = function () {
        if (x.readyState === 4 && cb) {
          try { cb(JSON.parse(x.responseText)); } catch (e) { cb(null); }
        }
      };
      try { x.send(body ? JSON.stringify(body) : null); } catch (e) {}
    }

    function esc(v) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
      });
    }

    function fmtSize(n) {
      n = Number(n) || 0;
      if (n < 1024) return n + ' B';
      if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
      if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
      return (n / 1073741824).toFixed(2) + ' GB';
    }

    function fmtSpeed(n) {
      n = Number(n) || 0;
      if (!n) return '';
      return fmtSize(n) + '/s';
    }

    function updateBadge() {
      if (!badge) return;
      var n = data.unread || 0;
      if (n <= 0) badge.classList.add('hidden');
      else {
        badge.classList.remove('hidden');
        badge.textContent = n > 99 ? '99+' : String(n);
      }
      var m = (data.counts && data.counts.message) || 0;
      var tabMsg = document.getElementById('inbox_tab_msg_n');
      if (tabMsg) tabMsg.textContent = m ? m : '';
    }

    function renderEvents() {
      var items = data.items || [];
      if (!items.length) {
        list.innerHTML = '<div class="inbox_empty"><strong>暂无消息</strong><p>好友私信、申请与成就动态会出现在这里。</p></div>';
        return;
      }
      var html = '';
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var label = kindLabels[it.kind] || '通知';
        var ico = kindIcons[it.kind] || '!';
        var href = it.url || '/';
        html += '<a class="inbox_item' + (it.read ? '' : ' unread') + '" href="' + esc(href) + '">' +
          '<span class="inbox_item_ico">' + esc(ico) + '</span>' +
          '<span class="inbox_item_who"><b>' + esc(it.title) + '</b>' +
          '<em>' + esc(it.body) + '</em><time>' + esc((it.at || '').slice(5, 16)) + '</time></span>' +
          '<span class="inbox_item_tag">' + esc(label) + '</span></a>';
      }
      list.innerHTML = html;
    }

    function renderDownloads() {
      var items = downloadItems || [];
      if (!items.length) {
        list.innerHTML = '<div class="inbox_empty"><strong>暂无下载任务</strong><p>在客户端安装游戏后，进度会实时显示在这里。</p></div>';
        return;
      }
      var html = '';
      for (var i = 0; i < items.length; i++) {
        var d = items[i];
        var done = d.status === 'done';
        var failed = d.status === 'failed';
        var pc = Math.max(0, Math.min(100, Number(d.percent) || 0));
        var phase = { queued: '排队中', downloading: '下载中', extracting: '解压中', installing: '安装中', done: '已完成', failed: '失败' }[d.phase] || d.phase || '处理中';
        html += '<div class="inbox_dl">' +
          '<div class="inbox_dl_head"><b>' + esc(d.name) + '</b><span>' + (done ? '100%' : failed ? '失败' : pc + '%') + ' \u00b7 ' + esc(phase) + '</span></div>' +
          '<div class="inbox_dl_bar"><i style="width:' + (failed ? 100 : pc) + '%' + (failed ? ';background:#7a7a7a' : '') + '"></i></div>' +
          '<div class="inbox_dl_meta' + (done ? ' done' : '') + '"><span>' + fmtSize(d.received) + ' / ' + fmtSize(d.total) + '</span><span>' +
          (done ? '安装完成' : failed ? '下载失败' : fmtSpeed(d.speed_bps)) + '</span></div></div>';
      }
      list.innerHTML = html;
    }

    function render() {
      if (tab === 'downloads') renderDownloads();
      else renderEvents();
    }

    function load() {
      xhr('GET', '/api/inbox', null, function (d) { if (d && d.ok) { data = d; updateBadge(); if (tab === 'events') render(); } });
      xhr('GET', '/api/inbox/downloads', null, function (d) {
        if (d && d.ok) {
          downloadItems = d.items || [];
          var active = 0;
          for (var i = 0; i < downloadItems.length; i++) if (downloadItems[i].status === 'active') active++;
          var tabDl = document.getElementById('inbox_tab_dl_n');
          if (tabDl) tabDl.textContent = active ? active : '';
          if (tab === 'downloads') render();
        }
      });
    }

    function open() { panel.hidden = false; load(); }
    function close() { panel.hidden = true; }

    bell.addEventListener('click', function (ev) {
      if (ev.stopPropagation) ev.stopPropagation();
      if (panel.hidden) open(); else close();
    });

    var tabs = panel.querySelectorAll('.inbox_tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        for (var j = 0; j < tabs.length; j++) tabs[j].classList.remove('on');
        this.classList.add('on');
        tab = this.getAttribute('data-tab');
        render();
      });
    }

    if (readall) readall.addEventListener('click', function () {
      xhr('POST', '/api/inbox/read', {}, function (d) {
        if (d && d.ok) { data.unread = 0; data.counts = {}; updateBadge(); if (tab === 'events') renderEvents(); }
      });
    });

    document.addEventListener('click', function (ev) {
      if (!panel.hidden && !panel.contains(ev.target) && ev.target !== bell) close();
    });

    load();
    setInterval(load, 15000);
  }

  domReady(function () {
    initCarousels();
    initDropdowns();
    initHoverCards();
    initTabs();
    initTabPreview();
    initWishlist();
    initVoting();
    initSearchSuggestions();
    initMainImageSwap();
    initGalleryCarousel();
    initFlash();
    initInstallButtons();
    initClientInstall();
    initChat();
    initDetails();
    initInbox();
  });

  document.addEventListener('keydown', function (e) {
    var key = e.key || e.keyCode;
    if (key === 'Escape' || key === 27) closeDropdowns();
  });
})();
