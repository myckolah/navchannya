/* progress.js — спільний для тренажерів на сайті (підключається першим скриптом у <head>).
   Дитина (пристрій прив'язано до скарбнички, є 'skarb-token'): раз на 20 с і при згортанні сторінки
     надсилає на сервер знімок свого прогресу (ключі тренажерів у localStorage) — save_progress.
   Батьки (адреса з ?batky=1, відкривається з batky.html → «Пройти як дитина»): тренажер працює на КОПІЇ
     прогресу дитини в пам'яті вкладки. Нічого не пишеться в сховище браузера, нічого не йде на сервер:
     ні монет, ні зірок, ні медалей дитині не додається. Закрили вкладку — копія зникла. */
(function () {
  var URL_ = 'https://dpqhimgevgugylzyetro.supabase.co', KEY = 'sb_publishable_7EkJF6pQXSUJOMivVo2FjQ_mp8IMVjA';
  var RX = /^(m3p50|m3ev|skarb-paid|[a-z0-9-]{1,30}-v[0-9]+(-errq|-age|-win)?)$/;   /* ключі прогресу тренажерів (зірки, черга помилок, вік зірок) + оплачені зірки */
  var ls; try { ls = window.localStorage; } catch (e) { return; }
  if (!ls) return;
  var parent = false;
  try { parent = new URLSearchParams(location.search).get('batky') === '1'; } catch (e) {}

  if (parent) {
    var snap = {}; try { snap = JSON.parse(ls.getItem('skarb-pv') || '{}') || {}; } catch (e) { snap = {}; }
    var mem = {}, k0 = snap.keys || {};
    for (var k in k0) if (Object.prototype.hasOwnProperty.call(k0, k) && (RX.test(k) || k === 'skarb-school')) mem[k] = String(k0[k]);   /* skarb-school — позначки школи для показу */
    var P = Storage.prototype, gI = P.getItem, sI = P.setItem, rI = P.removeItem, cl = P.clear;
    P.getItem = function (k) { if (this !== ls) return gI.apply(this, arguments); k = String(k); return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; };
    P.setItem = function (k, v) { if (this !== ls) return sI.apply(this, arguments); mem[String(k)] = String(v); };
    P.removeItem = function (k) { if (this !== ls) return rI.apply(this, arguments); delete mem[String(k)]; };
    P.clear = function () { if (this !== ls) return cl.apply(this, arguments); mem = {}; };
    /* Друга лінія захисту: жодних викликів сервера скарбнички з цієї вкладки. */
    if (window.fetch) { var f0 = window.fetch; window.fetch = function (u) { if (String((u && u.url) || u).indexOf('/rpc/') >= 0) return Promise.reject(new Error('режим батьків')); return f0.apply(this, arguments); }; }
    window.SKARB_PARENT_VIEW = true;
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    var when = '';
    if (snap.at) { var d = new Date(snap.at); if (!isNaN(d)) when = two(d.getDate()) + '.' + two(d.getMonth() + 1) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()); }
    var bar = function () {
      if (document.getElementById('pv-bar')) return;
      var b = document.createElement('div'); b.id = 'pv-bar';
      b.style.cssText = 'position:sticky;top:0;z-index:9999;background:#3b2f7a;color:#fff;font:600 14px/1.35 system-ui,sans-serif;padding:8px 12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap';
      var t = document.createElement('span'); t.style.flex = '1';
      t.textContent = '👀 Режим батьків · ' + (Object.keys(mem).length ? 'прогрес дитини' + (when ? ' станом на ' + when : '') : 'прогрес дитини ще не надходив — показано порожній') + ' · ваші відповіді ніде не зберігаються й монет не дають';
      var a = document.createElement('a'); a.href = 'batky.html'; a.textContent = '✕ Вийти'; a.style.cssText = 'color:#fff;text-decoration:underline;white-space:nowrap';
      b.appendChild(t); b.appendChild(a); document.body.insertBefore(b, document.body.firstChild);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bar); else bar();
    /* Переходи між тренажерами лишаються в режимі батьків; меню дитини → батьківська панель. */
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return;
      var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (x) { return; }
      if (u.origin !== location.origin || !/\.html$/.test(u.pathname)) return;
      var file = decodeURIComponent(u.pathname.split('/').pop());
      if (file === 'batky.html') return;
      if (file === 'index.html') { a.href = 'batky.html'; return; }
      u.searchParams.set('batky', '1'); a.href = u.href;
    }, true);
    return;
  }

  /* ---------- Дитина: знімки прогресу на сервер ---------- */
  var tok = null; try { tok = ls.getItem('skarb-token'); } catch (e) {}
  if (!tok || typeof fetch !== 'function') return;
  var SENT = 'skarb-pv-sent', busy = false, dead = false;
  var h = function (s) { var x = 5381; for (var i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return s.length + ':' + x; };
  function changed() {
    var sent = {}; try { sent = JSON.parse(ls.getItem(SENT) || '{}') || {}; } catch (e) { sent = {}; }
    var items = {}, sig = {}, n = 0;
    for (var i = 0; i < ls.length; i++) {
      var k = ls.key(i); if (!k || !RX.test(k)) continue;
      var v = ls.getItem(k); if (v == null || v.length > 1000000) continue;
      var s = h(v); if (sent[k] === s) continue;
      if (n < 30) { items[k] = v; sig[k] = s; n++; }
    }
    return { items: items, sig: sig, n: n, sent: sent };
  }
  function send(keep) {
    if (busy || dead || (navigator && navigator.onLine === false)) return;
    var c = changed(); if (!c.n) return;
    var body = JSON.stringify({ p_token: tok, p_items: c.items });
    busy = true;
    fetch(URL_ + '/rest/v1/rpc/save_progress', { method: 'POST', keepalive: !!keep && body.length < 60000,
      headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: body })
      .then(function (r) {
        busy = false;
        if (r.ok) { for (var k in c.sig) c.sent[k] = c.sig[k]; try { ls.setItem(SENT, JSON.stringify(c.sent)); } catch (e) {} }
        else if (r.status === 401 || r.status === 403) dead = true;
      }, function () { busy = false; });
  }
  /* ---------- Дитина: підтягнути прогрес з інших пристроїв ----------
     При відкритті сторінки беремо з сервера найсвіжіший знімок кожного ключа (з будь-якого пристрою дитини).
     - тут ключа немає (новий пристрій, очищений браузер) → беремо серверний;
     - зірки уроків української → зводимо: по кожному уроку найкраща з двох (зірки ніколи не зменшуються);
     - математика (m3p50) → по кожній темі окремо: медаль переважає її відсутність; обидві з медаллю — свіжіша
       за датою медалі (mt); без медалі в обох — де більше відповідей (n). Рекорди (best) — найкращий,
       черга помилок і пріоритети — об'єднання; решта налаштувань — тутешні;
     - зірки української разом із їхнім віком (-age) → по уроку після старіння: більше зірок, за рівних — пізніше підтвердження;
     - оплачені зірки (skarb-paid) → по кожному уроку запис із новішою подією (спад dec / ★★★ t3 / оплата ti), m3 — «або»;
     - позначки школи (load_school) → у localStorage['skarb-school'], зміна теж дає одне перезавантаження;
     - вікно зірок ЯДС (-win) → по уроку запис із пізнішим t (той пристрій, де урок проходили останнім);
     - черга помилок і журнал подій → серверні, якщо тут з останнього надсилання нічого не змінилось, інакше тутешні.
     Якщо щось узято і відповідь прийшла швидко (до 4 с) — сторінка один раз перезавантажується, щоб тренажер це показав.
     Якщо відповідь запізнилась — нічого не пишемо (тренажер уже працює), зведемо при наступному відкритті. */
  var t0 = Date.now(), pulled = false;
  function merge(k, mine, theirs) {
    try {
      if (/-v[0-9]+$/.test(k)) {             /* українська: {урок: зірки} → найкраща */
        var a = JSON.parse(mine) || {}, b = JSON.parse(theirs) || {}, ch = false, x;
        for (x in b) {
          if (!(x in a)) { a[x] = b[x]; ch = true; }
          else if (typeof a[x] === 'number' && typeof b[x] === 'number' && b[x] > a[x]) { a[x] = b[x]; ch = true; }
        }
        return ch ? JSON.stringify(a) : mine;      /* без змін — рядок тутешній, щоб не перезавантажувати даремно */
      }
      if (/-v[0-9]+-win$/.test(k)) {         /* вікно ЯДС: {урок:{a,t}} → по уроку пізніший t */
        var wa = JSON.parse(mine) || {}, wb = JSON.parse(theirs) || {}, wc = false, y, ta, tb;
        for (y in wb) { tb = (wb[y] && wb[y].t) || 0; ta = (wa[y] && wa[y].t) || 0; if (!(y in wa) || tb > ta) { wa[y] = wb[y]; wc = true; } }
        return wc ? JSON.stringify(wa) : mine;
      }
      if (k === 'm3p50') return mergeMath(mine, theirs);
      if (k === 'skarb-paid') return mergePaid(mine, theirs);
    } catch (e) {}
    return mine;                              /* -errq, m3ev: тутешні */
  }
  /* Математика: зведення по темах. prog.ts не порівнюємо — він міняється при будь-якому збереженні, навіть від відкриття. */
  function mergeMath(mine, theirs) {
    var a = JSON.parse(mine) || {}, b = JSON.parse(theirs) || {}, ch = false, x;
    var sa = a.st || (a.st = {}), sb = b.st || {};
    if (sa.ts) { delete sa.ts; ch = true; }   /* службовий час, не тема (див. 15-state.js) */
    for (x in sb) {
      if (x === 'ts') continue;
      var p = sa[x], q = sb[x]; if (!q) continue;
      var take = false;
      if (!p) take = true;
      else if (!!q.medal !== !!p.medal) take = !!q.medal;
      else if (q.medal) take = (q.mt || 0) > (p.mt || 0);
      else take = (q.n || 0) > (p.n || 0);
      if (take && JSON.stringify(p) !== JSON.stringify(q)) { sa[x] = q; ch = true; }
    }
    var ba = a.best || (a.best = {}), bb = b.best || {};
    for (x in bb) if (typeof bb[x] === 'number' && (ba[x] == null || bb[x] > ba[x])) { ba[x] = bb[x]; ch = true; }
    var ea = a.errq || (a.errq = []), id = function (e) { return e.m + '|' + e.l + '|' + JSON.stringify(e.g); }, seen = {};
    ea.forEach(function (e) { seen[id(e)] = 1; });
    (b.errq || []).forEach(function (e) { if (e && !seen[id(e)]) { ea.push(e); seen[id(e)] = 1; ch = true; } });
    if (b.prio) { var pa = a.prio || (a.prio = {}); for (x in b.prio) if (!(x in pa)) { pa[x] = b.prio[x]; ch = true; } }
    if (!ch) return mine;
    a.ts = Math.max(a.ts || 0, b.ts || 0);
    return JSON.stringify(a);
  }
  /* Оплачені зірки української: {розділ/урок: {best, t3}, розділ/_import: час}. */
  function mergePaid(mine, theirs) {
    var a = JSON.parse(mine) || {}, b = JSON.parse(theirs) || {}, ch = false, x;
    for (x in b) {
      var p = a[x], q = b[x];
      if (p == null) { a[x] = q; ch = true; }
      else if (typeof q === 'number' && typeof p === 'number') { if (q > p) { a[x] = q; ch = true; } }
      else if (q && typeof q === 'object' && p && typeof p === 'object') {
        /* Урок: перемагає запис із новішою подією (спад зірки dec, перші ★★★ t3, оплата improve ti);
           за рівних — більший best. Так спад best після згасання зірки не «відкочується» старою копією. */
        var tp = Math.max(p.dec || 0, p.t3 || 0, p.ti || 0), tq = Math.max(q.dec || 0, q.t3 || 0, q.ti || 0);
        var w = tq > tp ? q : tp > tq ? p : ((q.best || 0) > (p.best || 0) ? q : p);
        var o = {}; for (var y in w) o[y] = w[y];
        if (p.m3 || q.m3) o.m3 = true;
        o.t3 = Math.max(p.t3 || 0, q.t3 || 0) || o.t3;
        if (JSON.stringify(o) !== JSON.stringify(p)) { a[x] = o; ch = true; }
      }
    }
    return ch ? JSON.stringify(a) : mine;
  }
  /* Українська: зірки (<розділ>-v1) і їхній вік (<розділ>-v1-age) зводяться разом, по кожному уроку.
     Спершу обидві сторони «старіють» за правилом тренажера (кожні 42 дні без повтору — мінус зірка),
     потім перемагає більше зірок; за рівних — пізніше підтвердження. Тож стара копія з іншого пристрою
     не воскрешає зірки, що вже згасли, і не скидає годинник. */
  var GONE = 42 * 864e5;
  function effSA(s, t, now, guess) {
    s = +s || 0; if (!s) return [0, null];
    if (!t || guess) return [s, null];            /* вік невідомий (стара версія або «зараз» за замовчуванням) — без дати */
    var k = Math.max(0, Math.floor((now - t) / GONE)); s = Math.max(0, s - k);
    return s ? [s, t + k * GONE] : [0, null];
  }
  function sameObj(a, b) { var x; for (x in a) if (JSON.stringify(a[x]) !== JSON.stringify(b[x])) return false; for (x in b) if (!(x in a)) return false; return true; }
  /* Дати зірок, яким тренажер поставив «зараз» (AGE._g) або яких немає: беремо з історії подій на сервері (lesson_ages).
     Наявні справжні дати не чіпаємо. */
  function fillAges(ages) {
    var ch = false;
    for (var i = 0; i < ls.length; i++) {
      var k = ls.key(i); if (!k || !/-v[0-9]+$/.test(k)) continue;
      var srv = ages[k]; if (!srv) continue;
      var st = {}, ag = {}; try { st = JSON.parse(ls.getItem(k) || '{}') || {}; ag = JSON.parse(ls.getItem(k + '-age') || '{}') || {}; } catch (e) { continue; }
      var g = ag._g || {}, c = false;
      for (var x in st) {
        if (!(+st[x] > 0) || !srv[x]) continue;
        if (!ag[x] || g[x]) { ag[x] = +srv[x]; delete g[x]; c = true; }
      }
      if (c) { if (Object.keys(g).length) ag._g = g; else delete ag._g; try { ls.setItem(k + '-age', JSON.stringify(ag)); ch = true; } catch (e) {} }
    }
    return ch;
  }
  function mergeSA(locS, locA, srvS, srvA) {
    var a = {}, aa = {}, b = {}, bb = {}, now = Date.now(), x;
    try { a = JSON.parse(locS || '{}') || {}; } catch (e) {} try { aa = JSON.parse(locA || '{}') || {}; } catch (e) {}
    try { b = JSON.parse(srvS || '{}') || {}; } catch (e) {} try { bb = JSON.parse(srvA || '{}') || {}; } catch (e) {}
    var oS = {}, oA = {}, keys = {};
    for (x in a) keys[x] = 1; for (x in b) keys[x] = 1;
    var ga = aa._g || {}, gb = bb._g || {}, og = {};
    for (x in keys) {
      var ea = effSA(a[x], aa[x], now, ga[x]), eb = effSA(b[x], bb[x], now, gb[x]);
      var srvWins = eb[0] > ea[0] || (eb[0] === ea[0] && eb[0] > 0 && (eb[1] || -1) > (ea[1] || -1));
      var w = srvWins ? eb : ea;
      if (w[0]) {
        oS[x] = w[0];
        if (w[1]) oA[x] = w[1];
        else { var g0 = srvWins ? bb : aa, gg = srvWins ? gb : ga; if (g0[x]) { oA[x] = g0[x]; if (gg[x]) og[x] = 1; } }   /* дата невідома — лишаємо «здогадку» з позначкою */
      }
    }
    if (Object.keys(og).length) oA._g = og;
    if (aa._g && !oA._g && !Object.keys(aa._g).length) oA._g = aa._g;
    return [sameObj(oS, a) ? locS : JSON.stringify(oS), sameObj(oA, aa) ? locA : JSON.stringify(oA)];
  }
  function maxAge(mine, theirs) {
    var a = {}, b = {}, ch = false, x; try { a = JSON.parse(mine) || {}; b = JSON.parse(theirs) || {}; } catch (e) { return mine; }
    for (x in b) if (typeof b[x] === 'number' && !(a[x] >= b[x])) { a[x] = b[x]; ch = true; }
    return ch ? JSON.stringify(a) : mine;
  }
  /* «Що вже вивчили в школі»: позначки батьків із сервера → localStorage['skarb-school'] = {math, ukr, yds, at}.
     null для предмета = батьки ще не задавали; тоді тренажер лишає свої старі позначки. */
  function schoolOf(x) { try { var o = JSON.parse(x || 'null'); return o ? JSON.stringify({ math: o.math || null, ukr: o.ukr || null, yds: o.yds || null }) : null; } catch (e) { return null; } }
  function pull() {
    if (dead || typeof fetch !== 'function') { pulled = true; return; }
    var rpc = function (name) {
      return fetch(URL_ + '/rest/v1/rpc/' + name, { method: 'POST',
        headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_token: tok }) })
        .then(function (r) {
          if (r.status === 401 || r.status === 403) { dead = true; return null; }
          return r.ok ? r.json() : null;
        }, function () { return null; });
    };
    Promise.all([rpc('load_progress'), rpc('load_school'), rpc('lesson_ages')])
      .then(function (res) {
        var rows = res[0], sch = res[1], ages = res[2];
        pulled = true;
        var late = Date.now() - t0 > 4000;      /* запізно — прогрес і перезавантаження не чіпаємо, щоб не заважати тренажеру */
        var touched = false;
        if (sch && typeof sch === 'object') {
          var nv = JSON.stringify({ math: sch.math || null, ukr: sch.ukr || null, yds: sch.yds || null });
          if (schoolOf(ls.getItem('skarb-school')) !== nv) {
            try { ls.setItem('skarb-school', JSON.stringify({ math: sch.math || null, ukr: sch.ukr || null, yds: sch.yds || null, at: Date.now() })); if (!late) touched = true; } catch (e) {}
          }
        }
        var guard = 'skarb-pv-reload';
        var reload = function () {
          if (!touched) return;
          var last = 0; try { last = +sessionStorage.getItem(guard) || 0; } catch (e) {}
          if (Date.now() - last > 30000) { try { sessionStorage.setItem(guard, String(Date.now())); } catch (e) {} location.reload(); }
        };
        if (late) return reload();
        if (!rows || !rows.length) { if (ages && typeof ages === 'object' && fillAges(ages)) touched = true; return reload(); }
        var sent = {}; try { sent = JSON.parse(ls.getItem(SENT) || '{}') || {}; } catch (e) { sent = {}; }
        var srvMap = {}; rows.forEach(function (r) { if (r && r.key) srvMap[r.key] = r.data; });
        var put = function (k, val, srv) {
          var loc = ls.getItem(k);
          if (val == null || val === loc) { if (srv != null && loc != null && h(loc) === h(srv)) sent[k] = h(srv); return; }
          if (val === srv) sent[k] = h(srv);
          try { ls.setItem(k, val); touched = true; } catch (e) {}
        };
        rows.forEach(function (row) {
          var k = row.key, srv = row.data; if (!RX.test(k) || srv == null) return;
          if (/-v[0-9]+-age$/.test(k) && srvMap[k.slice(0, -4)] != null) return;      /* зводиться разом із зірками */
          if (/-v[0-9]+$/.test(k)) {
            var ka = k + '-age', r2 = mergeSA(ls.getItem(k), ls.getItem(ka), srv, srvMap[ka]);
            put(k, r2[0], srv); if (srvMap[ka] != null || r2[1] != null) put(ka, r2[1], srvMap[ka]);
            return;
          }
          if (/-v[0-9]+-age$/.test(k)) { var la = ls.getItem(k); put(k, la == null ? srv : maxAge(la, srv), srv); return; }
          var loc = ls.getItem(k), hs = h(srv);
          if (loc != null && h(loc) === hs) { sent[k] = hs; return; }
          var val;
          if (loc == null) val = srv;
          else if (k === 'm3p50' || k === 'skarb-paid' || /-v[0-9]+-win$/.test(k)) val = merge(k, loc, srv);   /* зірки/медалі не губляться */
          else val = sent[k] === h(loc) ? srv : loc;                             /* -errq, m3ev */
          if (h(val) === h(loc || '')) return;
          if (val === srv) sent[k] = hs;                                          /* інакше зведене піде на сервер як зміна */
          try { ls.setItem(k, val); touched = true; } catch (e) {}
        });
        try { ls.setItem(SENT, JSON.stringify(sent)); } catch (e) {}
        if (ages && typeof ages === 'object' && fillAges(ages)) touched = true;
        reload();
      })
      .catch(function () { pulled = true; });
  }
  pull();
  setTimeout(function first() { if (!pulled && Date.now() - t0 < 15000) return setTimeout(first, 1000); send(); }, 3000);
  setInterval(function () { if (pulled) send(); }, 20000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') send(true); });
  window.addEventListener('pagehide', function () { send(true); });
})();
