// AppNatal — lembretes diários de prémios e lista de prendas.
// Sem Supabase configurado, os dados ficam neste aparelho (localStorage).
// Com Supabase e sessão iniciada, ficam na conta e sincronizam entre aparelhos.
{
const CATS = ['Supermercado', 'Banco', 'Roupa', 'Restauração', 'Outro'];
const cfg = window.APPNATAL || {};
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = n => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(n || 0);
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const url = v => { v = String(v || '').trim(); if (!v) return ''; if (!/^https?:\/\//i.test(v)) v = 'https://' + v; return /^https:\/\//i.test(v) ? v : ''; };
const num = v => { const n = parseFloat(String(v || '').replace(/\s|€/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const tickSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const TABLE = { apps: 'apps', gifts: 'gifts' };

const data = { apps: [], gifts: [] };
let today = dayKey(), cat = 'Supermercado', session = null;
const sb = cfg.supabaseUrl && cfg.supabaseKey && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey) : null;
const online = () => !!(sb && session);

/* ---------- armazenamento ---------- */
const local = {
  get(k) { try { return JSON.parse(localStorage.getItem('natal-' + k) || '[]'); } catch (e) { return []; } },
  put(k, v) { try { localStorage.setItem('natal-' + k, JSON.stringify(v)); } catch (e) {} },
};
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('natal-' + k); localStorage.setItem('natal-' + k, v); } catch (e) {} };

async function load() {
  if (!online()) { data.apps = local.get('apps'); data.gifts = local.get('gifts'); render(); return; }
  for (const k of ['apps', 'gifts']) {
    const { data: rows, error } = await sb.from(TABLE[k]).select('*');
    if (error) { warn('Não foi possível carregar os dados. Verifica a ligação.'); return; }
    data[k] = rows;
  }
  warn(''); render();
}
async function save(k, item) {
  const i = data[k].findIndex(x => x.id === item.id);
  if (i < 0) data[k].push(item); else data[k][i] = item;
  render();
  if (!online()) return local.put(k, data[k]);
  const { user_id, ...body } = item;
  const { error } = await sb.from(TABLE[k]).upsert({ ...body, user_id: session.user.id });
  if (error) warn('Não foi possível guardar. Verifica a ligação e tenta outra vez.');
}
async function del(k, id) {
  data[k] = data[k].filter(x => x.id !== id); render();
  if (!online()) return local.put(k, data[k]);
  const { error } = await sb.from(TABLE[k]).delete().eq('id', id);
  if (error) warn('Não foi possível apagar. Verifica a ligação.');
}
// Primeira vez com conta: copia o que estava só neste aparelho.
async function migrate() {
  for (const k of ['apps', 'gifts']) {
    const rows = local.get(k);
    if (!rows.length) continue;
    const { error } = await sb.from(TABLE[k]).upsert(rows.map(r => ({ ...r, user_id: session.user.id })));
    if (!error) local.put(k, []);
  }
}
function warn(t) { const a = $('#aviso'); a.textContent = t; a.hidden = !t; }

/* ---------- desenho ---------- */
function render() {
  today = dayKey();
  const d = new Date(), y = d.getMonth() === 11 && d.getDate() > 25 ? d.getFullYear() + 1 : d.getFullYear();
  const left = Math.round((new Date(y, 11, 25) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  $('#days').innerHTML = (left === 0 ? 'Hoje!' : left) + '<small>' + (left === 0 ? 'é dia de Natal' : left === 1 ? 'dia para o Natal' : 'dias para o Natal') + '</small>';
  $('#hoje').textContent = d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });

  const apps = [...data.apps].sort((a, b) => (a.feito === today) - (b.feito === today) || String(a.nome).localeCompare(b.nome, 'pt'));
  const done = apps.filter(a => a.feito === today).length;
  $('#pct').textContent = done + '/' + apps.length;
  $('#arc').setAttribute('stroke-dashoffset', 263.9 * (1 - (apps.length ? done / apps.length : 0)));
  $('#l-apps').innerHTML = apps.length ? apps.map(a => {
    const u = url(a.link), ok = a.feito === today;
    return `<li class="row${ok ? ' done' : ''}">
    <button class="tick" data-t="apps" data-id="${esc(a.id)}" aria-label="${ok ? 'Desmarcar' : 'Marcar como resgatado'}: ${esc(a.nome)}">${tickSvg}</button>
    <div class="info" tabindex="0" data-t="apps" data-id="${esc(a.id)}"><div class="nm">${esc(a.nome)}</div><div class="meta"><span class="tag">${esc(a.cat)}</span>${esc(a.nota)}</div></div>
    <div class="act">${u ? `<a class="go" href="${esc(u)}" target="_blank" rel="noopener">Abrir</a>` : ''}<button class="ed" data-e="apps" data-id="${esc(a.id)}" aria-label="Editar ${esc(a.nome)}">Editar</button></div></li>`;
  }).join('') : '<li class="empty">Ainda não tens apps. Adiciona a primeira em baixo: supermercados, bancos, lojas…</li>';

  const gifts = [...data.gifts].sort((a, b) => (!!a.comprado - !!b.comprado) || (a.criado || 0) - (b.criado || 0));
  const tot = gifts.reduce((s, g) => s + num(g.preco), 0), pago = gifts.filter(g => g.comprado).reduce((s, g) => s + num(g.preco), 0);
  $('#sum').innerHTML = `<div><b>${gifts.filter(g => g.comprado).length} de ${gifts.length}</b><span>prendas compradas</span></div><div><b>${eur(pago)}</b><span>já gasto</span></div><div><b>${eur(tot - pago)}</b><span>falta gastar</span></div>`;
  $('#l-gifts').innerHTML = gifts.length ? gifts.map(g => {
    const u = url(g.link), foto = String(g.foto || '').startsWith('data:image/') ? g.foto : '';
    return `<li class="row${g.comprado ? ' done' : ''}">
    <button class="tick" data-t="gifts" data-id="${esc(g.id)}" aria-label="${g.comprado ? 'Desmarcar' : 'Marcar como comprada'}: ${esc(g.nome)}">${tickSvg}</button>
    ${foto ? `<img class="thumb" src="${esc(foto)}" alt="">` : `<span class="thumb" aria-hidden="true">${esc(String(g.nome || '?').charAt(0).toUpperCase())}</span>`}
    <div class="info" tabindex="0" data-t="gifts" data-id="${esc(g.id)}"><div class="nm">${esc(g.nome)}</div><div class="meta price">${g.preco ? eur(num(g.preco)) : 'Sem preço'}</div></div>
    <div class="act">${u ? `<a class="go" href="${esc(u)}" target="_blank" rel="noopener">Loja</a>` : ''}<button class="ed" data-e="gifts" data-id="${esc(g.id)}" aria-label="Editar ${esc(g.nome)}">Editar</button></div></li>`;
  }).join('') : '<li class="empty">A lista está vazia. Adiciona a primeira prenda em baixo.</li>';

  $('#sync-off').hidden = !!sb;
  $('#f-login').hidden = !sb || !!session;
  $('#c-sessao').hidden = !session;
  if (session) $('#s-email').textContent = session.user.email;
}

/* ---------- ações nas listas ---------- */
function toggle(k, id) {
  const it = data[k].find(x => x.id === id); if (!it) return;
  const n = { ...it };
  if (k === 'apps') n.feito = n.feito === today ? '' : today; else n.comprado = !n.comprado;
  save(k, n);
}
document.addEventListener('click', e => {
  const t = e.target.closest('.tick,.info'); if (t) return toggle(t.dataset.t, t.dataset.id);
  const ed = e.target.closest('.ed'); if (ed) openEdit(ed.dataset.e, ed.dataset.id);
});
document.addEventListener('keydown', e => {
  const t = e.target.closest && e.target.closest('.info');
  if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(t.dataset.t, t.dataset.id); }
});

const TABS = ['hoje', 'prendas', 'conta'];
function tab(v) { for (const n of TABS) { $('#v-' + n).hidden = n !== v; $('#t-' + n).setAttribute('aria-selected', n === v); } pref('tab', v); }
for (const n of TABS) $('#t-' + n).onclick = () => tab(n);

function chips() { $('#cats').innerHTML = CATS.map(c => `<button type="button" aria-pressed="${c === cat}" data-c="${c}">${c}</button>`).join(''); }
$('#cats').onclick = e => { const b = e.target.closest('button'); if (b) { cat = b.dataset.c; chips(); } };

$('#f-app').onsubmit = e => {
  e.preventDefault(); const nome = $('#a-nome').value.trim(); if (!nome) return;
  save('apps', { id: newId(), nome, cat, link: $('#a-link').value.trim(), nota: $('#a-nota').value.trim(), feito: '', criado: Date.now() });
  e.target.reset(); $('#a-nome').focus();
};

// Reduz a imagem para ~240px, para caber na base de dados sem pesar.
function shrink(file) {
  return new Promise(res => {
    if (!file) return res('');
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, 240 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.75));
      };
      img.onerror = () => res(''); img.src = r.result;
    };
    r.onerror = () => res(''); r.readAsDataURL(file);
  });
}
$('#f-gift').onsubmit = async e => {
  e.preventDefault(); const nome = $('#g-nome').value.trim(); if (!nome) return;
  const foto = await shrink($('#g-foto').files[0]);
  save('gifts', { id: newId(), nome, preco: $('#g-preco').value.trim(), link: $('#g-link').value.trim(), foto, comprado: false, criado: Date.now() });
  e.target.reset(); $('#g-nome').focus();
};

/* editar / apagar com anular */
const dlg = $('#dlg'); let editing = null;
function openEdit(k, id) {
  const it = data[k].find(x => x.id === id); if (!it) return; editing = { k, it };
  const f = $('#f-ed');
  f.innerHTML = (k === 'apps'
    ? `<h3>Editar app</h3><label>Nome<input id="e-nome" value="${esc(it.nome)}" required></label>
      <label>Categoria<select id="e-cat">${CATS.map(c => `<option${c === it.cat ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
      <label>Link<input id="e-link" value="${esc(it.link)}" inputmode="url"></label><label>Nota<input id="e-nota" value="${esc(it.nota)}"></label>`
    : `<h3>Editar prenda</h3><label>Nome<input id="e-nome" value="${esc(it.nome)}" required></label>
      <label>Preço (€)<input id="e-preco" value="${esc(it.preco)}" inputmode="decimal"></label>
      <label>Link<input id="e-link" value="${esc(it.link)}" inputmode="url"></label><label>Nova imagem<input id="e-foto" type="file" accept="image/*"></label>`)
    + '<div class="btns"><button type="button" class="btn del" id="e-del">Apagar</button><button type="button" class="btn ghost" id="e-x">Cancelar</button><button class="btn">Guardar</button></div>';
  $('#e-x').onclick = () => dlg.close();
  $('#e-del').onclick = () => { const { k, it } = editing; dlg.close(); del(k, it.id); toast('“' + it.nome + '” apagado', () => save(k, it)); };
  dlg.showModal();
}
$('#f-ed').onsubmit = async e => {
  e.preventDefault(); const { k, it } = editing, n = { ...it };
  n.nome = $('#e-nome').value.trim() || it.nome; n.link = $('#e-link').value.trim();
  if (k === 'apps') { n.cat = $('#e-cat').value; n.nota = $('#e-nota').value.trim(); }
  else { n.preco = $('#e-preco').value.trim(); const f = await shrink($('#e-foto').files[0]); if (f) n.foto = f; }
  dlg.close(); save(k, n);
};

let tt;
function toast(msg, undo) {
  $('#toast-t').textContent = msg; const t = $('#toast'); t.style.display = 'flex';
  $('#toast-u').onclick = () => { undo(); t.style.display = 'none'; };
  clearTimeout(tt); tt = setTimeout(() => t.style.display = 'none', 6000);
}

/* ---------- conta ---------- */
const lmsg = t => $('#login-msg').textContent = t;
$('#f-login').onsubmit = async e => {
  e.preventDefault(); lmsg('A entrar…');
  const { error } = await sb.auth.signInWithPassword({ email: $('#l-email').value.trim(), password: $('#l-pass').value });
  lmsg(error ? 'Email ou palavra-passe errados.' : '');
};
$('#b-criar').onclick = async () => {
  const email = $('#l-email').value.trim(), password = $('#l-pass').value;
  if (!email || password.length < 6) return lmsg('Escreve o email e uma palavra-passe com pelo menos 6 caracteres.');
  lmsg('A criar conta…');
  const { data: r, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] } });
  if (error) return lmsg('Não foi possível criar a conta: ' + error.message);
  lmsg(r.session ? '' : 'Conta criada. Abre o email de confirmação e depois volta aqui para entrar.');
};
$('#b-sair').onclick = async () => { await pushOff(true); await sb.auth.signOut(); };

/* ---------- avisos (Web Push) ---------- */
const pmsg = t => $('#push-msg').textContent = t;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
$('#hora').innerHTML = Array.from({ length: 24 }, (_, h) => `<option value="${h}">${String(h).padStart(2, '0')}:00</option>`).join('');
$('#hora').value = pref('hora') || '9';

async function currentSub() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const reg = await navigator.serviceWorker.ready; return reg.pushManager.getSubscription();
}
async function pushState() {
  const sub = await currentSub().catch(() => null);
  $('#b-push').textContent = sub ? 'Desativar avisos' : 'Ativar avisos';
  $('#b-push').disabled = !online();
  if (!sb) pmsg('Os avisos precisam da sincronização configurada (ver LEIA-ME).');
  else if (!session) pmsg('Entra na tua conta para ativar os avisos.');
  else if (sub) pmsg('Avisos ativos neste aparelho, todos os dias às ' + $('#hora').selectedOptions[0].text + '.');
  else pmsg('Recebes uma notificação por dia com os prémios que ainda faltam resgatar.');
}
async function pushOn() {
  if (isIOS && !standalone()) return pmsg('No iPhone, primeiro adiciona a app ao ecrã principal (ver em baixo) e abre-a pelo ícone.');
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return pmsg('Este browser não suporta notificações.');
  if (await Notification.requestPermission() !== 'granted') return pmsg('As notificações foram recusadas. Ativa-as nas definições do browser.');
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(cfg.vapidPublicKey) });
    const j = sub.toJSON();
    const { error } = await sb.from('push_subs').upsert({ endpoint: j.endpoint, user_id: session.user.id, sub: j, hora: +$('#hora').value, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Lisbon' });
    if (error) throw error;
  } catch (e) { pmsg('Não foi possível ativar os avisos.'); return; }
  pushState();
}
async function pushOff(quiet) {
  const sub = await currentSub().catch(() => null); if (!sub) return;
  if (online()) await sb.from('push_subs').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe().catch(() => {});
  if (!quiet) pushState();
}
$('#b-push').onclick = async () => { $('#b-push').disabled = true; (await currentSub().catch(() => null)) ? await pushOff() : await pushOn(); $('#b-push').disabled = false; };
$('#hora').onchange = async () => {
  pref('hora', $('#hora').value);
  const sub = await currentSub().catch(() => null);
  if (sub && online()) await sb.from('push_subs').update({ hora: +$('#hora').value, ultimo: null }).eq('endpoint', sub.endpoint);
  pushState();
};

/* ---------- arranque ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (['prendas', 'conta'].includes(pref('tab'))) tab(pref('tab'));
chips(); load(); pushState();
setInterval(() => { if (dayKey() !== today) render(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) online() ? load() : render(); });

if (sb) {
  sb.auth.onAuthStateChange((ev, s) => {
    const was = session?.user?.id; session = s;
    if ((s?.user?.id || null) === (was || null) && ev !== 'INITIAL_SESSION') return;
    setTimeout(async () => { if (session) await migrate(); await load(); pushState(); }, 0);
  });
}
}
