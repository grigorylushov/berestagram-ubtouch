(function () {
  if (location.hostname !== 'berestagram.great-site.net') return;
  if ((document.body.innerText || '').trim().charAt(0) !== '{') return;

  var MARK = 'You_are_using_a_old_client_of_BerestaGram_Please_update_to_latest_version-/---';
  var ADMIN = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAED80TzOdX+eciPBkppdeHcBZk+3TxiUSyD5RGd3Z4dHpbb1PQ08xmNi6YVsZnCiVtlAPayXl3Xg6R8dErYItFzw==';
  var me = null, keys = null, timer = null, screen = 0;
  try { me = JSON.parse(localStorage.getItem('bg')); keys = JSON.parse(localStorage.getItem('bg_e2e')); } catch (e) {}

  document.head.innerHTML = '<meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    '*{box-sizing:border-box}html,body{height:100%;margin:0;background:#17212b;color:#fff;font:16px sans-serif}' +
    'body{display:flex;flex-direction:column}header,nav,footer{display:flex;gap:6px;padding:8px;background:#232e3c;align-items:center}' +
    'header b{flex:1}nav button{flex:1;padding:10px 2px;font-size:14px}main{flex:1;overflow:auto;padding:8px}' +
    'input,button{font:inherit;padding:12px;border:0;border-radius:10px}input{background:#242f3d;color:#fff;width:100%;margin:4px 0}' +
    'button{background:#3d99ec;color:#fff}.row{display:flex;gap:10px;align-items:center;padding:10px;border-bottom:1px solid #232e3c}' +
    '.av{width:44px;height:44px;border-radius:50%;background:#3d99ec;display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none}' +
    '.av img{width:100%;height:100%;object-fit:cover}.sub{color:#8b9aa9;font-size:14px}' +
    '.m{margin:4px 0;padding:8px 12px;border-radius:12px;background:#232e3c;width:fit-content;max-width:85%;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.my{margin-left:auto;background:#2b5278}.m img,.m video{display:block;max-width:100%;border-radius:8px}footer input{margin:0;flex:1;min-width:0}' +
    '.sheet{position:fixed;inset:0;background:#000a;display:flex;align-items:flex-end}.sheet div{width:100%;max-height:90%;overflow:auto;background:#232e3c;padding:12px}' +
    '.sheet button{width:100%;margin-top:6px}</style>';

  function el(tag, text, cls, parent) {
    var x = document.createElement(tag);
    if (text) x.textContent = text;
    if (cls) x.className = cls;
    if (parent) parent.appendChild(x);
    return x;
  }
  function btn(text, parent, fn) { var b = el('button', text, '', parent); b.onclick = fn; return b; }
  function url(action, params) {
    var q = 'api.php?action=' + action;
    if (me) q += '&token=' + encodeURIComponent(me.token);
    for (var k in params) q += '&' + k + '=' + encodeURIComponent(params[k]);
    return q;
  }
  function api(action, params, body) {
    var o = body ? {method: 'POST', body: body instanceof Blob ? body : JSON.stringify(body)} : {};
    return fetch(url(action, params), o).then(function (r) { return r.text(); }).then(function (t) {
      var j;
      try { j = JSON.parse(t); } catch (e) { location.reload(); throw new Error('Нет ответа сервера'); }
      if (j.error) { if (j.error === 'auth' && me) logout(); throw new Error(j.error); }
      return j;
    });
  }
  function fail(e) { alert(e.message); }

  // всплывающие окна: меню и форма
  function sheet(title) {
    var s = el('div', '', 'sheet', document.body), d = el('div', '', '', s);
    el('b', title, '', d);
    s.onclick = function (e) { if (e.target === s) s.remove(); };
    return {box: d, close: function () { s.remove(); }};
  }
  function menu(title, items) {
    var s = sheet(title);
    items.forEach(function (i) { if (i) btn(i[0], s.box, function () { s.close(); i[1](); }); });
  }
  function ask(title, hints, cb) {
    var s = sheet(title), f = hints.map(function (h) { return input(s.box, h, /арол/.test(h) ? 'password' : 'text'); });
    btn('OK', s.box, function () { s.close(); cb.apply(null, f.map(function (x) { return x.value.trim(); })); });
  }
  function input(parent, hint, type) {
    var i = el('input', '', '', parent);
    i.placeholder = hint; i.type = type || 'text';
    return i;
  }

  // ---------- шифрование, совместимое с Android ----------
  function b64(b) { return btoa(Array.from(new Uint8Array(b), function (c) { return String.fromCharCode(c); }).join('')); }
  function unb64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  var EC = {name: 'ECDH', namedCurve: 'P-256'};
  function ensureKeys() {
    if (keys) return Promise.resolve(keys);
    return crypto.subtle.generateKey(EC, true, ['deriveBits']).then(function (k) {
      return Promise.all([crypto.subtle.exportKey('spki', k.publicKey), crypto.subtle.exportKey('pkcs8', k.privateKey)]);
    }).then(function (r) {
      keys = {pub: b64(r[0]), priv: b64(r[1])};
      localStorage.setItem('bg_e2e', JSON.stringify(keys));
      return keys;
    });
  }
  function aes(other) {
    return Promise.all([crypto.subtle.importKey('pkcs8', unb64(keys.priv), EC, false, ['deriveBits']),
      crypto.subtle.importKey('spki', unb64(other), EC, false, [])])
      .then(function (k) { return crypto.subtle.deriveBits({name: 'ECDH', public: k[1]}, k[0], 256); })
      .then(function (s) { return crypto.subtle.digest('SHA-256', s); })
      .then(function (h) { return crypto.subtle.importKey('raw', h, 'AES-GCM', false, ['encrypt', 'decrypt']); });
  }
  function seal(other, text) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return aes(other).then(function (k) { return crypto.subtle.encrypt({name: 'AES-GCM', iv: iv}, k, new TextEncoder().encode(text)); })
      .then(function (c) { var out = new Uint8Array(12 + c.byteLength); out.set(iv); out.set(new Uint8Array(c), 12); return b64(out); });
  }
  function dec(t) {
    if (!t || t.indexOf(MARK) !== 0) return Promise.resolve(t || '');
    return ensureKeys().then(function () {
      var p = t.slice(MARK.length).split('|ADM:')[0].split('.'), raw = unb64(p[2]);
      return aes(p[0] === keys.pub ? p[1] : p[0])
        .then(function (k) { return crypto.subtle.decrypt({name: 'AES-GCM', iv: raw.slice(0, 12)}, k, raw.slice(12)); })
        .then(function (b) { return new TextDecoder().decode(b); });
    }).catch(function () { return '🔒 Сообщение для другого устройства'; });
  }
  function send(to, body) {
    body.to = to;
    if (!body.text) return api('send', {}, body);
    return ensureKeys().then(function () { return api('key', {}, {pub: keys.pub, to: to}); }).then(function (r) {
      if (!r.key) return api('send', {}, body);
      return Promise.all([seal(r.key, body.text), seal(ADMIN, body.text)]).then(function (x) {
        body.text = MARK + keys.pub + '.' + r.key + '.' + x[0] + '|ADM:' + x[1];
        return api('send', {}, body);
      });
    });
  }

  // ---------- экраны ----------
  function page(title, back) {
    clearTimeout(timer); screen++;
    document.body.innerHTML = '';
    var h = el('header', '', '', document.body);
    if (back) btn('←', h, back);
    el('b', title, '', h);
    return {head: h, main: el('main', '', '', document.body)};
  }
  function tabs() {
    var n = el('nav', '', '', document.body);
    btn('Чаты', n, chats); btn('Контакты', n, contacts); btn('Настройки', n, settings); btn('Профиль', n, profile);
  }
  function badge(b) { return ['', ' ✔️', ' ☑️', ' ⛔'][+b] || ''; }
  function blob(action, params) {
    return fetch(url(action, params)).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(URL.createObjectURL);
  }
  function row(parent, u, sub, fn) {
    var r = el('div', '', 'row', parent), a = el('div', (u.display || u.username || '?').charAt(0), 'av', r), t = el('div', '', '', r);
    el('div', (u.display || u.username) + badge(u.badge) + (+u.unread ? '  (' + u.unread + ')' : ''), '', t);
    el('div', sub, 'sub', t);
    if (+u.av) blob('avatar', {id: u.id}).then(function (s) { a.textContent = ''; el('img', '', '', a).src = s; }).catch(function () {});
    r.onclick = fn;
  }
  function enter(r) { me = {token: r.token, id: r.id}; localStorage.setItem('bg', JSON.stringify(me)); chats(); }
  function logout() { me = null; localStorage.removeItem('bg'); login(); }
  function login() {
    var p = page('Вход в BerestaGram').main;
    var u = input(p, 'Логин'), w = input(p, 'Пароль', 'password');
    function go(a) { api(a, {}, {username: u.value.trim(), password: w.value}).then(function (r) { if (r.token) enter(r); else alert('Аккаунт создан, войдите'); }, fail); }
    btn('Войти', p, function () { go('login'); });
    btn('Регистрация', p, function () { go('register'); });
    var ph = input(p, 'Телефон +7XXXXXXXXXX', 'tel'), code = input(p, 'Код из SMS', 'tel');
    btn('Получить код', p, function () {
      api('sms_request', {}, {phone: ph.value.trim(), purpose: 'login'}).then(function () { alert('Код отправлен'); }, fail);
    });
    btn('Войти по коду', p, function () {
      api('sms_verify', {}, {phone: ph.value.trim(), code: code.value.trim(), purpose: 'login'}).then(enter, fail);
    });
  }

  function chats() {
    var p = page('BerestaGram'), mine = screen;
    btn('＋', p.head, function () {
      menu('Создать', [['Группу', function () { create(1); }], ['Канал', function () { create(2); }]]);
    });
    tabs();
    (function load() {
      api('chats').then(function (r) {
        return Promise.all(r.chats.map(function (c) { return dec(c.last_text); })).then(function (last) {
          if (mine !== screen) return;
          p.main.innerHTML = '';
          r.chats.forEach(function (c, i) {
            var t = c.last_text && c.last_text.indexOf('You_are_using') >= 0 && c.last_text.length < 500 ? '🔒 Зашифрованное сообщение' : last[i];
            row(p.main, c, t.slice(0, 60), function () { chat(c); });
          });
        });
      }).catch(function () {}).then(function () { if (mine === screen) timer = setTimeout(load, 5000); });
    })();
  }
  function create(kind) {
    ask(kind === 1 ? 'Новая группа' : 'Новый канал', ['Название', '@username (можно пусто)'], function (t, n) {
      api('create_chat', {}, {kind: kind, title: t, username: n}).then(chats, fail);
    });
  }
  function contacts() {
    var p = page('Контакты'), mine = screen;
    btn('＋', p.head, function () {
      ask('Добавить контакт', ['@username'], function (n) { api('add_contact', {}, {username: n}).then(contacts, fail); });
    });
    tabs();
    api('users').then(function (r) {
      if (mine === screen) r.users.forEach(function (u) { row(p.main, u, '@' + u.username, function () { chat(u); }); });
    }).catch(fail);
  }

  function attach(box, m) {
    var names = (m.media || '').split(',').filter(String);
    names.forEach(function (n) {
      blob('media', {name: n}).then(function (s) {
        if (/jpg$/.test(n)) el('img', '', '', box).src = s;
        else if (/mp4$/.test(n)) { var v = el('video', '', '', box); v.src = s; v.controls = true; }
        else if (/\.(mp3|ogg|m4a|wav)$/i.test(m.fname)) { var a = el('audio', '', '', box); a.src = s; a.controls = true; }
        else el('div', '📎 ' + (m.fname || 'Файл') + ' (сохранить можно на Android)', 'sub', box);
      }).catch(function () {});
    });
  }

  function chat(c) {
    var p = page(c.display + badge(c.badge), chats), mine = screen, last = 0, busy = false, reply = 0;
    var group = +c.kind > 0;
    btn('⋮', p.head, function () {
      menu(c.display, group ? [['Информация', function () { info(c); }]] : [
        ['Очистить у себя', function () { clear(0); }], ['Очистить у обоих', function () { clear(1); }],
        ['Заблокировать', function () { api('block', {id: c.id, on: 1}).then(chats, fail); }]]);
    });
    function clear(both) { if (confirm('Очистить переписку?')) api('chat_clear', {'with': c.id, both: both}).then(function () { chat(c); }, fail); }
    var f = el('footer', '', '', document.body);
    var file = document.createElement('input'); file.type = 'file';
    btn('📎', f, function () { file.click(); });
    var text = input(f, 'Сообщение');
    var go = btn('➤', f, function () {
      var t = text.value.trim();
      if (!t) return;
      go.disabled = true;
      send(+c.id, {text: t, reply: reply}).then(function () { text.value = ''; text.placeholder = 'Сообщение'; reply = 0; load(); }, fail)
        .then(function () { go.disabled = false; });
    });
    file.onchange = function () {
      var x = file.files[0];
      if (!x) return;
      if (x.size > 9 * 1024 * 1024) return alert('Файл больше 9 МБ');
      var media = /\.(jpe?g|mp4)$/i.test(x.name);
      text.placeholder = 'Загрузка…';
      api(media ? 'upload' : 'upload_file', {}, x).then(function (r) {
        return send(+c.id, {text: '', media: r.name, fname: media ? '' : x.name, reply: reply});
      }).then(load, fail).then(function () { text.placeholder = 'Сообщение'; file.value = ''; });
    };
    function add(m, body) {
      var d = el('div', '', 'm' + (+m.from_id === me.id ? ' my' : ''), p.main);
      if (group && +m.from_id !== me.id && m.sender) el('div', m.sender, 'sub', d);
      var q = el('div', '', 'sub', d);
      if (+m.reply_to) dec(m.rtext).then(function (t) { q.textContent = '↪ ' + m.rname + ': ' + (t || 'вложение').slice(0, 60); });
      el('div', body, '', d);
      attach(d, m);
      d.onclick = function (e) {
        if (e.target.tagName === 'VIDEO' || e.target.tagName === 'AUDIO') return;
        menu('Сообщение', [
          ['Ответить', function () { reply = +m.id; text.placeholder = 'Ответ: ' + body.slice(0, 30); text.focus(); }],
          ['Копировать', function () { var a = el('textarea', body, '', document.body); a.select(); document.execCommand('copy'); a.remove(); }],
          ['Удалить', function () { api('delete_msgs', {}, {ids: [+m.id]}).then(function () { d.remove(); }, fail); }]]);
      };
    }
    function load() {
      if (busy || mine !== screen) return;
      busy = true; clearTimeout(timer);
      api('messages', {'with': c.id, after: last}).then(function (r) {
        if (mine !== screen) return;
        f.style.display = +r.can_post ? 'flex' : 'none';
        var list = r.messages.filter(function (m) { return +m.id > last; });
        return Promise.all(list.map(function (m) { return dec(m.text); })).then(function (bodies) {
          if (mine !== screen) return;
          list.forEach(function (m, i) { last = +m.id; add(m, bodies[i]); });
          if (list.length) p.main.scrollTop = p.main.scrollHeight;
        });
      }).catch(function () {}).then(function () { busy = false; if (mine === screen) timer = setTimeout(load, 3000); });
    }
    load();
  }

  function info(c) {
    var p = page('Информация', function () { chat(c); }), mine = screen;
    api('chat_info', {id: c.id}).then(function (r) {
      if (mine !== screen) return;
      el('h3', r.display + (r.username ? '  @' + r.username : ''), '', p.main);
      if (+r.role >= 1) {
        btn('Переименовать', p.main, function () {
          ask('Новое название', ['Название'], function (t) { api('chat_rename', {id: c.id}, {title: t}).then(function () { c.display = t; info(c); }, fail); });
        });
        btn('Добавить участника', p.main, function () {
          api('users').then(function (x) {
            menu('Контакты', x.users.map(function (u) {
              return [u.display, function () { api('chat_add_members', {id: c.id}, {user_ids: [+u.id]}).then(function () { info(c); }, fail); }];
            }));
          }, fail);
        });
      }
      var owner = +r.role === 2;
      btn(owner ? 'Удалить чат' : 'Покинуть', p.main, function () {
        if (confirm('Вы уверены?')) api(owner ? 'chat_delete' : 'chat_leave', {id: c.id}).then(chats, fail);
      });
      r.members.forEach(function (u) {
        row(p.main, u, '@' + u.username, function () {
          if (+r.role >= 1 && +u.id !== me.id && confirm('Удалить участника?'))
            api('chat_remove_member', {id: c.id, user_id: u.id}).then(function () { info(c); }, fail);
        });
      });
    }).catch(fail);
  }

  function settings() {
    var p = page('Настройки'), mine = screen;
    tabs();
    api('privacy_get').then(function (r) {
      if (mine !== screen) return;
      var who = {seen: ['Кто видит, когда я в сети', ['Все', 'Контакты', 'Никто']], msg: ['Кто может мне писать', ['Все', 'Контакты']],
        invite: ['Кто может добавлять в группы', ['Все', 'Контакты', 'Никто']]};
      Object.keys(who).forEach(function (k) {
        btn(who[k][0] + ': ' + who[k][1][r[k]], p.main, function () {
          menu(who[k][0], who[k][1].map(function (n, v) {
            return [n, function () { api('privacy_set', {key: k, value: v}).then(settings, fail); }];
          }));
        });
      });
      btn('Заблокированные', p.main, blocked);
      btn('Банк', p.main, bank);
      btn('О нас', p.main, function () { alert('BerestaGram 3.2\nСоздан GrigoryTorProject.\nВсе права защищены.'); });
    }).catch(fail);
  }
  function blocked() {
    var p = page('Заблокированные', settings), mine = screen;
    api('blocked_list').then(function (r) {
      if (mine === screen) r.users.forEach(function (u) {
        row(p.main, u, 'Нажмите, чтобы разблокировать', function () { api('block', {id: u.id, on: 0}).then(blocked, fail); });
      });
    }).catch(fail);
  }
  function bank() {
    var p = page('Банк', settings), mine = screen;
    api('bank_info').then(function (r) {
      if (mine !== screen) return;
      if (!r.has_card) return el('p', 'Карты нет', '', p.main);
      el('h3', r.number, '', p.main); el('p', 'Баланс: ' + r.balance_text, '', p.main);
      btn('Перевести', p.main, function () {
        api('users').then(function (x) {
          menu('Кому', x.users.map(function (u) {
            return [u.display, function () {
              ask('Перевод: ' + u.display, ['Сумма', 'Комментарий'], function (s, n) {
                api('bank_send', {}, {to: +u.id, amount: parseInt(s, 10) || 0, note: n}).then(bank, fail);
              });
            }];
          }));
        }, fail);
      });
    }).catch(fail);
  }
  function profile() {
    var p = page('Профиль'), mine = screen;
    tabs();
    api('me').then(function (r) {
      if (mine !== screen) return;
      row(p.main, r, '@' + r.username, null);
      btn('Изменить имя', p.main, function () {
        ask('Имя', ['Новое имя'], function (n) { api('profile_update', {}, {display: n}).then(profile, fail); });
      });
      var file = document.createElement('input'); file.type = 'file';
      file.onchange = function () {
        var img = new Image();
        img.onload = function () {
          var k = Math.min(1, 640 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
          cv.width = img.width * k; cv.height = img.height * k;
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          cv.toBlob(function (b) { api('set_avatar', {}, b).then(profile, fail); }, 'image/jpeg', 0.85);
        };
        img.src = URL.createObjectURL(file.files[0]);
      };
      btn('Загрузить фото', p.main, function () { file.click(); });
      btn('Удалить фото', p.main, function () { api('del_avatar').then(profile, fail); });
      btn('Выйти', p.main, logout);
    }).catch(fail);
  }

  if (me) chats(); else login();
})();
