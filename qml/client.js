(function () {
  if (location.hostname !== 'berestagram.great-site.net') return;
  if ((document.body.innerText || '').trim().charAt(0) !== '{') return; // ещё идёт проверка хостинга

  var me = null, timer = null, screen = 0;
  try { me = JSON.parse(localStorage.getItem('bg')); } catch (e) {}

  document.head.innerHTML = '<meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    '*{box-sizing:border-box}html,body{height:100%;margin:0;background:#17212b;color:#fff;font:16px sans-serif}' +
    'body{display:flex;flex-direction:column}header{padding:12px;background:#232e3c;display:flex;gap:12px;align-items:center}' +
    'header b{flex:1}main{flex:1;overflow:auto;padding:8px}input,button{font:inherit;padding:12px;border:0;border-radius:10px}' +
    'input{background:#242f3d;color:#fff;width:100%;margin:4px 0}button{background:#3d99ec;color:#fff}' +
    '.row{padding:12px;border-bottom:1px solid #232e3c}.sub{color:#8b9aa9;font-size:14px}' +
    '.m{margin:4px 0;padding:8px 12px;border-radius:12px;background:#232e3c;width:fit-content;max-width:85%;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.my{margin-left:auto;background:#2b5278}footer{display:flex;gap:6px;padding:6px}footer input{margin:0}</style>';

  function el(tag, text, cls, parent) {
    var x = document.createElement(tag);
    if (text) x.textContent = text;
    if (cls) x.className = cls;
    if (parent) parent.appendChild(x);
    return x;
  }
  function api(action, params, body) {
    var q = 'api.php?action=' + action;
    if (me) q += '&token=' + encodeURIComponent(me.token);
    for (var k in params) q += '&' + k + '=' + encodeURIComponent(params[k]);
    return fetch(q, body ? {method: 'POST', body: JSON.stringify(body)} : {})
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var j;
        try { j = JSON.parse(t); } catch (e) { location.reload(); throw new Error('Нет ответа сервера'); }
        if (j.error) {
          if (j.error === 'auth' && me) logout();
          throw new Error(j.error);
        }
        return j;
      });
  }
  function fail(e) { alert(e.message); }
  function page(title, back) {
    clearTimeout(timer); screen++;
    document.body.innerHTML = '';
    var h = el('header', '', '', document.body);
    if (back) el('button', '←', '', h).onclick = back;
    el('b', title, '', h);
    return {head: h, main: el('main', '', '', document.body)};
  }
  function input(parent, hint, type) {
    var i = el('input', '', '', parent);
    i.placeholder = hint; i.type = type || 'text';
    return i;
  }
  function enter(r) {
    me = {token: r.token, id: r.id};
    localStorage.setItem('bg', JSON.stringify(me));
    chats();
  }
  function logout() { me = null; localStorage.removeItem('bg'); login(); }

  function login() {
    var p = page('Вход в BerestaGram').main;
    var u = input(p, 'Логин'), w = input(p, 'Пароль', 'password');
    el('button', 'Войти по паролю', '', p).onclick = function () {
      api('login', {}, {username: u.value.trim(), password: w.value}).then(enter, fail);
    };
    var ph = input(p, 'Телефон +7XXXXXXXXXX', 'tel'), code = input(p, 'Код из SMS', 'tel');
    el('button', 'Получить код', '', p).onclick = function () {
      api('sms_request', {}, {phone: ph.value.trim(), purpose: 'login'}).then(function () { alert('Код отправлен'); }, fail);
    };
    el('button', 'Войти по коду', '', p).onclick = function () {
      api('sms_verify', {}, {phone: ph.value.trim(), code: code.value.trim(), purpose: 'login'}).then(enter, fail);
    };
  }

  function show(t) {
    return (t || '').indexOf('You_are_using') >= 0 ? '🔒 Зашифровано (откройте на Android)' : t;
  }

  function chats() {
    var p = page('Чаты');
    el('button', 'Выйти', '', p.head).onclick = logout;
    var mine = screen;
    (function load() {
      api('chats').then(function (r) {
        if (mine !== screen) return;
        p.main.innerHTML = '';
        r.chats.forEach(function (c) {
          var row = el('div', '', 'row', p.main);
          el('div', c.display + (+c.unread ? '  (' + c.unread + ')' : ''), '', row);
          el('div', show(c.last_text).slice(0, 80), 'sub', row);
          row.onclick = function () { chat(c); };
        });
      }).catch(function () {}).then(function () {
        if (mine === screen) timer = setTimeout(load, 5000);
      });
    })();
  }

  function chat(c) {
    var p = page(c.display, chats), mine = screen, last = 0, busy = false;
    var f = el('footer', '', '', document.body), text = input(f, 'Сообщение');
    var btn = el('button', '➤', '', f);
    function load() {
      if (busy || mine !== screen) return;
      busy = true; clearTimeout(timer);
      api('messages', {'with': c.id, after: last}).then(function (r) {
        if (mine !== screen) return;
        f.style.display = +r.can_post ? 'flex' : 'none';
        r.messages.forEach(function (m) {
          if (+m.id <= last) return;
          last = +m.id;
          var body = show(m.text) || (+m.mtype ? '📎 Вложение (пока не поддерживается)' : '');
          el('div', (m.sender && +m.from_id !== me.id ? m.sender + '\n' : '') + body,
             'm' + (+m.from_id === me.id ? ' my' : ''), p.main);
        });
        if (r.messages.length) p.main.scrollTop = p.main.scrollHeight;
      }).catch(function () {}).then(function () {
        busy = false;
        if (mine === screen) timer = setTimeout(load, 3000);
      });
    }
    btn.onclick = function () {
      var t = text.value.trim();
      if (!t) return;
      btn.disabled = true;
      api('send', {}, {to: +c.id, text: t}).then(function () { text.value = ''; load(); }, fail)
        .then(function () { btn.disabled = false; });
    };
    load();
  }

  if (me) chats(); else login();
})();
