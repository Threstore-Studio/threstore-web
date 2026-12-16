
(function () {
  var toastEl = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'tr-demo-toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  window.__demoToast = toast;
  document.addEventListener('submit', function (e) {
    e.preventDefault();
    toast('静态演示站点：登录、提交与支付等交互功能已关闭');
  }, true);
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a') : null;
    if (!a) return;
    var h = a.getAttribute('href');
    if (h === '#' || (h && h.indexOf('javascript:') === 0)) {
      e.preventDefault();
      toast('该入口在静态演示中未包含');
    }
  }, true);
  try {
    var origFetch = window.fetch;
    window.fetch = function (input) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (/^\/(api|chat\/poll|chat\/thread|chat\/group\/poll)/.test(url)) {
        return Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
      }
      return origFetch.apply(this, arguments);
    };
  } catch (err) {}
  try {
    var origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
      if (typeof url === 'string' && /^\/(api|chat\/poll|chat\/thread)/.test(url)) {
        return origOpen.call(this, 'GET', 'data:application/json,{}');
      }
      return origOpen.apply(this, arguments);
    };
  } catch (err) {}
})();
