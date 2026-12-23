/* Вкладка «🔬 Досліди» для батьківської панелі (batky.html). ЧЕРНЕТКА — у панель ще не підключено.
   Як підключити (див. README дослідів):
     1) у batky.html після <script src="names.js"></script> додати:  <script src="doslidy.js"></script><script src="batky_doslid.js"></script>
     2) у список вкладок додати кнопку «🔬 Досліди», що викликає doslidTab();
     3) у start() після purge(); додати doslidPurge();
   Використовує з batky.html: sb, E, fmtT, tab(), alertBox(), errView(). */
const DOSLID_BY = Object.fromEntries((typeof DOSLIDY !== 'undefined' ? DOSLIDY : []).map(d => [d.id, d]));
const dTitle = id => DOSLID_BY[id] ? DOSLID_BY[id].emoji + ' ' + DOSLID_BY[id].title : id;
async function dSigned(path){ if (!path) return null; try { const { data } = await sb.storage.from('doslid').createSignedUrl(path, 3600); return data && data.signedUrl; } catch (e) { return null; } }

/* Фото й голос дослідів зберігаються 30 днів після перевірки (rates.doslid.keep_days) */
async function doslidPurge(){ try {
  const { data } = await sb.rpc('doslid_to_purge'); if (!data || !data.length) return;
  const paths = data.flatMap(r => r.paths || []);
  if (paths.length) { const { error } = await sb.storage.from('doslid').remove(paths); if (error) return; }
  await sb.rpc('doslid_mark_purged', { p_ids: data.map(r => r.id) });
} catch (e) {} }

async function doslidTab(){
  const { data: rows, error } = await sb.from('doslid_runs').select('*').in('status', ['pending', 'retry']).order('submitted_at', {ascending: false});
  if (error) { errView(error); return; }
  const { data: done } = await sb.from('doslid_runs').select('exp_id,status,coins,predict_coins,decided_at').in('status', ['approved', 'rejected']).order('decided_at', {ascending: false}).limit(10);
  const { data: permits } = await sb.from('doslid_permits').select('exp_id,expires_at').is('used_at', null).gt('expires_at', new Date().toISOString());
  const need = Object.values(DOSLID_BY).filter(d => d.safety !== 'сам');
  let h = `<div class="card"><b>Дозволи на досліди «з дорослим»</b><p class="small mut">Дозвіл одноразовий і діє добу. Натискайте, коли будете поруч.</p>`
    + need.map(d => { const p = (permits || []).find(x => x.exp_id === d.id);
        return `<div class="row" style="justify-content:space-between;margin:6px 0"><span>${E(dTitle(d.id))}</span>${p ? `<span class="badge">дозволено до ${fmtT(p.expires_at)}</span>`
          : `<button class="btn small" data-permit="${d.id}">Дозволити</button>`}</div>`; }).join('') + `</div>`;
  h += rows.length ? '' : '<div class="card mut">Немає дослідів на перевірку.</div>';
  for (const r of rows) {
    const d = DOSLID_BY[r.exp_id] || {questions: [], predict: {opts: []}};
    const [p1, p2, au] = await Promise.all([dSigned(r.photo1_path), dSigned(r.photo2_path), dSigned(r.audio_path)]);
    h += `<div class="card"><div class="row" style="justify-content:space-between"><b>${E(dTitle(r.exp_id))}</b><span class="badge">${r.status === 'retry' ? 'чекає доповнення' : 'на перевірку'}</span></div>
      <div class="small mut">${fmtT(r.created_at)} → ${fmtT(r.submitted_at)} · прогноз: «${E((d.predict.opts || [])[r.predict] || '?')}» · запитання: ${r.answers_ok ?? '—'} з ${d.questions.length}</div>
      <div class="photos">${[p1, p2].filter(Boolean).map(u => `<a href="${u}" target="_blank"><img src="${u}"></a>`).join('')}</div>
      ${au ? `<audio controls src="${au}" style="width:100%"></audio>` : ''}
      ${r.conclusion_text ? `<p style="white-space:pre-wrap">${E(r.conclusion_text)}</p>` : ''}
      <textarea placeholder="Коментар для дитини (необов’язково)" id="dc-${r.id}"></textarea>
      <div class="row" style="margin-top:6px"><button class="btn" data-dd="approved" data-id="${r.id}">✅ Зарахувати</button>
        <button class="btn sec" data-dd="retry" data-id="${r.id}">🔁 Доповнити висновок</button><button class="btn red" data-dd="rejected" data-id="${r.id}">❌ Не зараховувати</button></div></div>`;
  }
  h += `<h2>Нещодавно перевірено</h2><div class="card"><table>${(done || []).map(r => `<tr><td>${E(dTitle(r.exp_id))}</td><td>${r.status === 'approved' ? '✅' : '❌'}</td><td>+${Number(r.coins) + Number(r.predict_coins)}</td><td class="mut">${fmtT(r.decided_at)}</td></tr>`).join('') || '<tr><td class="mut">поки нічого</td></tr>'}</table></div>`;
  tab().innerHTML = h;
  tab().querySelectorAll('[data-permit]').forEach(b => b.onclick = async () => { b.disabled = true;
    const { error } = await sb.rpc('doslid_permit', {p_exp: b.dataset.permit}); if (error) alertBox(error.message); doslidTab(); });
  tab().querySelectorAll('[data-dd]').forEach(b => b.onclick = async () => { b.disabled = true;
    const { error } = await sb.rpc('doslid_decide', {p_run: b.dataset.id, p_status: b.dataset.dd, p_comment: document.getElementById('dc-' + b.dataset.id).value});
    if (error) alertBox(error.message); doslidTab(); });
}
