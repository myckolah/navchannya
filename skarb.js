/* Скарбничка — спільний модуль сторінок сайту (гаманець, «Читаю»).
   Сторінки предметів мають свою копію відправки черги; цей файл — для сторінок самої скарбнички. */
const SKARB = {
  url: 'https://dpqhimgevgugylzyetro.supabase.co',
  key: 'sb_publishable_7EkJF6pQXSUJOMivVo2FjQ_mp8IMVjA'
};
const Skarb = {
  token() { try { return localStorage.getItem('skarb-token'); } catch (e) { return null; } },
  setToken(t) { localStorage.setItem('skarb-token', t); },
  forget() { localStorage.removeItem('skarb-token'); },
  async rpc(fn, body) {
    const r = await fetch(SKARB.url + '/rest/v1/rpc/' + fn, {
      method: 'POST', headers: { apikey: SKARB.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
    });
    const txt = await r.text(); let data = null; try { data = JSON.parse(txt); } catch (e) { data = txt; }
    if (!r.ok) { const err = new Error((data && data.message) || ('HTTP ' + r.status)); err.code = data && data.code; err.status = r.status; throw err; }
    return data;
  },
  async pair(code, name) { const d = await Skarb.rpc('pair_device', { p_code: code, p_name: name }); Skarb.setToken(d.token); return d; },
  async state() { return Skarb.rpc('wallet_state', { p_token: Skarb.token() }); },
  async openChest(tier) { return Skarb.rpc('open_chest', { p_token: Skarb.token(), p_tier: tier }); },
  async flush() {
    const tok = Skarb.token(); if (!tok) return 0;
    let sent = 0;
    for (let round = 0; round < 20; round++) {
      let ob = []; try { ob = JSON.parse(localStorage.getItem('skarb-outbox') || '[]') || []; } catch (e) { }
      if (!ob.length) break;
      const batch = ob.slice(0, 200);
      await Skarb.rpc('submit_events', { p_token: tok, p_events: batch });
      const ids = new Set(batch.map(e => e.id));
      let cur = []; try { cur = JSON.parse(localStorage.getItem('skarb-outbox') || '[]') || []; } catch (e) { }
      localStorage.setItem('skarb-outbox', JSON.stringify(cur.filter(e => !ids.has(e.id))));
      sent += batch.length;
    }
    return sent;
  },
  photoUrl(path) { return path ? SKARB.url + '/storage/v1/object/public/toys/' + encodeURI(path) : ''; },
  coins(n) { return Math.floor(Number(n) || 0); },
  esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
  isUnpaired(e) { return e && (e.code === '28000'); }
};
