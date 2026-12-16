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
  async wishes() { return Skarb.rpc('my_wishes', { p_token: Skarb.token() }); },
  async uploadWish(blob) {
    const path = 'wish/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) + '.jpg';
    const r = await fetch(SKARB.url + '/storage/v1/object/toys/' + path, {
      method: 'POST', headers: { apikey: SKARB.key, Authorization: 'Bearer ' + SKARB.key, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }, body: blob
    });
    if (!r.ok) throw new Error('upload ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return path;
  },
  async suggest(name, path) { return Skarb.rpc('toy_suggest', { p_token: Skarb.token(), p_name: name, p_photo_path: path }); },
  async shrink(file, max) {
    /* Зменшення фото перед відправкою. Спершу через <img>: так iPhone правильно враховує поворот камери (EXIF).
       createImageBitmap на iPhone давав «стиснуте» фото з чорною смугою знизу (16.12.2026). */
    max = max || 1000;
    const draw = (src, w, h) => { const k = Math.min(1, max / Math.max(w, h)); const c = document.createElement('canvas');
      c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
      return new Promise(res => c.toBlob(res, 'image/jpeg', 0.82)); };
    try { const url = URL.createObjectURL(file); const img = new Image(); img.src = url; await img.decode();
      const b = await draw(img, img.naturalWidth, img.naturalHeight); URL.revokeObjectURL(url); if (b) return b; } catch (e) {}
    try { const bm = await createImageBitmap(file, { imageOrientation: 'from-image' }); const b = await draw(bm, bm.width, bm.height); if (b) return b; } catch (e) {}
    return file;
  },
  photoUrl(path) { return path ? SKARB.url + '/storage/v1/object/public/toys/' + encodeURI(path) : ''; },
  coins(n) { return Math.floor(Number(n) || 0); },
  esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
  isUnpaired(e) { return e && (e.code === '28000'); }
};
