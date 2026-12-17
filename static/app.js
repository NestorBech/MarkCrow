(() => {
'use strict';

/* ================= utilidades ================= */
const $ = (s, r = document) => r.querySelector(s);
const ic = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('mdv.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('mdv.' + k, JSON.stringify(v)); } catch {} },
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// API nativa (solo cuando corre dentro de una ventana pywebview)
const native = () => (window.pywebview && window.pywebview.api && window.pywebview.api.open_dialog ? window.pywebview.api : null);

const I = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  up: '<path d="M6 14l6-6 6 6"/>',
  down: '<path d="M6 10l6 6 6-6"/>',
  chevR: '<path d="M9 6l6 6-6 6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6L6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>',
  bold: '<path d="M7 5h6a3.5 3.5 0 010 7H7zM7 12h7a3.5 3.5 0 010 7H7z"/>',
  italic: '<path d="M19 4h-9M14 20H5M15 4L9 20"/>',
  strike: '<path d="M4 12h16M16.5 7.5C16 6 14.3 5 12 5 9.5 5 8 6.2 8 8c0 1.4 1 2.3 2.6 2.9M8 16.5C8.6 18 10.1 19 12.2 19c2.5 0 4-1.2 4-3 0-.8-.3-1.5-.9-2"/>',
  quote: '<path d="M7 7h4v4c0 3-1.5 5-4 6M15 7h4v4c0 3-1.5 5-4 6"/>',
  ul: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  ol: '<path d="M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M3.5 14h3l-3 4h3"/>',
  task: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4"/>',
  codeblock: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9.5 10l-2 2 2 2M14.5 10l2 2-2 2"/>',
  link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
  hr: '<path d="M4 12h3M10.5 12h3M17 12h3"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 10h18M3 15h18M9.5 4v16"/>',
  replace: '<path d="M14 4a1 1 0 0 1 1-1"/><path d="M15 10a1 1 0 0 1-1-1"/><path d="M21 4a1 1 0 0 0-1-1"/><path d="M21 9a1 1 0 0 1-1 1"/><path d="m3 7 3 3 3-3"/><path d="M6 10V5a2 2 0 0 1 2-2h2"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  replaceAll: '<path d="M14 14a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1"/><path d="M14 4a1 1 0 0 1 1-1"/><path d="M15 10a1 1 0 0 1-1-1"/><path d="M19 14a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1"/><path d="M21 4a1 1 0 0 0-1-1"/><path d="M21 9a1 1 0 0 1-1 1"/><path d="m3 7 3 3 3-3"/><path d="M6 10V5a2 2 0 0 1 2-2h2"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  wholeWord: '<circle cx="7" cy="12" r="3"/><path d="M10 9v6"/><circle cx="17" cy="12" r="3"/><path d="M14 7v8"/><path d="M22 17v1c0 .5-.5 1-1 1H3c-.5 0-1-.5-1-1v-1"/>',
  settings: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
};

/* ================= estado ================= */
const S = {
  tabs: [], active: null, seq: 0, untitled: 0,
  mode: store.get('mode', 'view'),
  zoom: store.get('zoom', 100),
  theme: document.documentElement.dataset.theme || 'light',
  q: '', cs: false, ww: false, idx: 0, total: 0,
};
const el = {
  tabs: $('#tabs'), menus: $('#menus'), mdtools: $('#mdtools'), editorPane: $('#editorPane'),
  previewPane: $('#previewPane'), preview: $('#preview'), panes: $('#panes'),
  q: $('#q'), repl: $('#repl'), count: $('#count'), replWrap: $('#replWrap'),
};
const cur = () => S.tabs.find((t) => t.id === S.active) || null;
// «Sucio» es una bandera, no una copia del texto: comparar contra una segunda
// copia completa de cada pestaña duplicaba la memoria de todos los archivos
// abiertos. La bandera la pone el evento input y la quita save().
const dirty = (t) => t.dirty;

/* ================= toasts / modal ================= */
function toast(msg, ms = 2200) {
  const d = document.createElement('div');
  d.className = 'toast'; d.textContent = msg;
  $('#toasts').append(d);
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 320); }, ms);
}
function askSave(name) {
  return new Promise((res) => {
    const m = $('#modal');
    $('#mTitle').textContent = `¿Guardar los cambios de «${name}»?`;
    $('#mText').textContent = 'Si no los guardas, se perderán.';
    const done = (v) => { m.classList.remove('show'); m.setAttribute('aria-hidden', 'true'); ['mSave', 'mDiscard', 'mCancel'].forEach((id) => ($('#' + id).onclick = null)); document.removeEventListener('keydown', onKey, true); res(v); };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done('cancel'); } };
    $('#mSave').onclick = () => done('save');
    $('#mDiscard').onclick = () => done('discard');
    $('#mCancel').onclick = () => done('cancel');
    document.addEventListener('keydown', onKey, true);
    m.classList.add('show'); m.setAttribute('aria-hidden', 'false');
    setTimeout(() => $('#mSave').focus(), 30);
  });
}

/* ================= Markdown ================= */
function sanitize(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,iframe,object,embed,link,meta,base,form').forEach((n) => n.remove());
  doc.body.querySelectorAll('*').forEach((n) => {
    [...n.attributes].forEach((a) => {
      const v = a.value.trim().toLowerCase();
      if (a.name.startsWith('on') || ((a.name === 'href' || a.name === 'src' || a.name === 'xlink:href') && /^(javascript|vbscript|data:text\/html)/.test(v))) n.removeAttribute(a.name);
    });
  });
  return doc.body.innerHTML;
}
function mdToHtml(src) {
  return sanitize(marked.parse(src, { gfm: true, breaks: false }));
}
// Expresión de búsqueda compartida: coincide solo con palabras completas si
// «Palabra completa» está activo, respetando «Distinguir mayúsculas».
function searchSrc() {
  let s = reEsc(S.q);
  if (S.ww) s = `(?<![\\w])${s}(?![\\w])`;
  return s;
}
function highlight(root, q, cs) {
  if (!q) return 0;
  const re = new RegExp(searchSrc(), cs ? 'g' : 'gi');
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = []; let n;
  while ((n = walker.nextNode())) nodes.push(n);
  let count = 0;
  nodes.forEach((node) => {
    const t = node.nodeValue; re.lastIndex = 0;
    let m, last = 0, any = false; const frag = document.createDocumentFragment();
    while ((m = re.exec(t))) {
      if (!m[0]) { re.lastIndex++; continue; }
      any = true; frag.append(t.slice(last, m.index));
      const mk = document.createElement('mark'); mk.className = 'hit'; mk.textContent = m[0];
      frag.append(mk); last = m.index + m[0].length; count++;
    }
    if (any) { frag.append(t.slice(last)); node.replaceWith(frag); }
  });
  return count;
}
// Las imágenes con rutas relativas (![](docs/x.png)) se resuelven contra la
// carpeta del documento abierto a través del endpoint /doc del servidor.
function rewriteImgs(root, t) {
  if (!t || !t.path) return;
  root.querySelectorAll('img[src]').forEach((im) => {
    const s = im.getAttribute('src') || '';
    if (!s || /^(https?:|data:|blob:|\/)/i.test(s)) return;
    im.src = '/doc?p=' + encodeURIComponent(t.path) + '&f=' + encodeURIComponent(s);
  });
}
function renderPreview() {
  const t = cur(); if (!t) return;
  const top = el.previewPane.scrollTop;
  el.preview.innerHTML = mdToHtml(t.ta.value);
  rewriteImgs(el.preview, t);
  el.preview.querySelectorAll('a[href]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
  el.preview.querySelectorAll('input[type=checkbox]').forEach((c, i) => { c.disabled = false; c.dataset.task = i; });
  if (S.q && S.mode !== 'edit') {
    S.total = highlight(el.preview, S.q, S.cs);
    if (S.idx >= S.total) S.idx = Math.max(0, S.total - 1);
    const marks = el.preview.querySelectorAll('mark.hit');
    marks[S.idx]?.classList.add('cur');
  }
  el.previewPane.scrollTop = top;
  updateCount();
}
let rafId = 0;
function scheduleRender() { cancelAnimationFrame(rafId); rafId = requestAnimationFrame(() => { renderPreview(); updateStatus(); }); }

el.preview.addEventListener('change', (e) => {
  const c = e.target; if (c.type !== 'checkbox' || c.dataset.task === undefined) return;
  const t = cur(); if (!t) return;
  const re = /^([ \t]*(?:[-*+]|\d+[.)])[ \t]+\[)([ xX])(\])/gm;
  const val = t.ta.value; let m, i = 0;
  while ((m = re.exec(val))) {
    if (i++ === +c.dataset.task) {
      const pos = m.index + m[1].length;
      t.ta.focus(); t.ta.setSelectionRange(pos, pos + 1);
      document.execCommand('insertText', false, m[2] === ' ' ? 'x' : ' ');
      break;
    }
  }
});

/* ================= pestañas ================= */
function makeTabEl(t) {
  const d = document.createElement('div');
  d.className = 'tab'; d.setAttribute('role', 'tab');
  d.innerHTML = `<span class="t-name"></span><span class="t-dot"></span><button class="t-close" title="Cerrar" aria-label="Cerrar pestaña">${ic(I.close)}</button>`;
  d.addEventListener('mousedown', (e) => { if (e.button === 1) { e.preventDefault(); closeTab(t.id); } });
  d.addEventListener('click', (e) => {
    if (e.target.closest('.t-close')) closeTab(t.id); else setActive(t.id);
  });
  return d;
}
// Avisa a Python de si hay cambios sin guardar. Es push y no pull porque al
// cerrar la ventana pywebview dispara su evento closing en el hilo de la UI y
// desde ahí una llamada evaluate_js se queda esperando a su propio hilo:
// la ventana se congela y hay que matar el proceso a mano.
let dirtyTimer = null;
function syncDirty() {
  const api = native();
  if (!api || !api.set_dirty) return;
  clearTimeout(dirtyTimer);
  dirtyTimer = setTimeout(() => {
    Promise.resolve(api.set_dirty(S.tabs.some(dirty))).catch(() => {});
  }, 120);
}
function flushDirty() {
  const api = native();
  if (!api || !api.set_dirty) return;
  clearTimeout(dirtyTimer);
  Promise.resolve(api.set_dirty(S.tabs.some(dirty))).catch(() => {});
}

function refreshTab(t) {
  t.el.querySelector('.t-name').textContent = t.name;
  t.el.title = t.path || t.name;
  t.el.classList.toggle('dirty', dirty(t));
  t.el.classList.toggle('active', t.id === S.active);
  syncDirty();
}
function refreshTitle() {
  const t = cur();
  document.title = t ? `${dirty(t) ? '● ' : ''}${t.name} — Markcrow` : 'Markcrow';
}
function pristine(t) { return !t.path && !t.handle && !t.ta.value; }

function openTab({ name, content = '', path = null, handle = null, saved = true, mode = null }) {
  // ya abierto
  if (path) { const ex = S.tabs.find((x) => x.path === path); if (ex) { setActive(ex.id); return ex; } }
  // reutilizar pestaña vacía sin tocar
  const only = S.tabs.length === 1 && pristine(S.tabs[0]) && !dirty(S.tabs[0]);
  if (only) closeTab(S.tabs[0].id, true);

  const t = { id: ++S.seq, name, path, handle };
  t.ta = document.createElement('textarea');
  t.ta.className = 'ed'; t.ta.spellcheck = false; t.ta.value = content;
  t.ta.setAttribute('aria-label', 'Editor Markdown');
  t.dirty = !saved;
  t.ta.addEventListener('input', () => { t.dirty = true; refreshTab(t); refreshTitle(); scheduleRender(); saveSessionLater(); if (S.q && S.mode === 'edit') { updateCount(true); } });
  t.ta.addEventListener('keydown', onEditorKey);
  t.ta.addEventListener('scroll', () => syncScroll(t));
  ['keyup', 'click', 'select', 'focus'].forEach((ev) => t.ta.addEventListener(ev, updateStatus));
  el.editorPane.append(t.ta);
  t.el = makeTabEl(t);
  el.tabs.append(t.el);
  S.tabs.push(t);
  setActive(t.id);
  t.el.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  if (mode) setMode(mode);
  saveSessionLater();
  return t;
}
function setActive(id) {
  const prev = S.active; S.active = id;
  S.tabs.forEach((t) => { t.ta.classList.toggle('active', t.id === id); refreshTab(t); });
  document.body.classList.toggle('empty', !S.tabs.length);
  if (prev !== id) { el.preview.classList.remove('swap'); void el.preview.offsetWidth; el.preview.classList.add('swap'); el.previewPane.scrollTop = 0; }
  const t = cur();
  if (t) { renderPreview(); if (S.q) runSearch(true); }
  else { el.preview.innerHTML = ''; }
  refreshTitle(); updateStatus(); renderWelcomeRecents(); saveSessionLater();
  t?.el.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}
async function closeTab(id, force = false) {
  const t = S.tabs.find((x) => x.id === id); if (!t) return false;
  if (!force && dirty(t)) {
    setActive(id);
    const r = await askSave(t.name);
    if (r === 'cancel') return false;
    if (r === 'save' && !(await save(t))) return false;
  }
  const i = S.tabs.indexOf(t);
  S.tabs.splice(i, 1);
  t.ta.remove();
  if (reduced || force) t.el.remove();
  else { t.el.classList.add('leave'); setTimeout(() => t.el.remove(), 220); }
  if (S.active === id) {
    const next = S.tabs[Math.min(i, S.tabs.length - 1)];
    S.active = null;
    if (next) setActive(next.id); else setActive(null);
  }
  flushDirty();
  saveSessionLater();
  return true;
}
function newFile() {
  S.untitled++;
  const t = openTab({ name: S.untitled === 1 ? 'Sin título' : `Sin título ${S.untitled}`, content: '', saved: false });
  if (S.mode === 'view') setMode('split');
  t.ta.focus();
  refreshTab(t);
}

/* ================= sesión: pestañas abiertas ================= */
// Se guarda en localStorage qué pestañas había abiertas (nombre, ruta, texto y
// si la pestaña estaba activa) para volver a abrirlas al arrancar, en el mismo
// orden. Se guarda el texto y no solo la ruta para que también se conserven los
// cambios sin guardar; si no cabe en localStorage se recurre a releer el archivo.
const SESS_MAX_TABS = 40;
const SESS_MAX_BYTES = 2 * 1024 * 1024;   // localStorage ronda los 5 MB; nos quedamos en la mitad
const restoreOnStart = () => store.get('restoreTabs', true);
let sessTimer = null, restoring = false;

function sessionSnapshot() {
  return {
    active: S.tabs.findIndex((t) => t.id === S.active),
    tabs: S.tabs.slice(0, SESS_MAX_TABS).map((t) => ({ name: t.name, path: t.path || null, value: t.ta.value, dirty: dirty(t) })),
  };
}
function persistSession(payload) {
  try {
    if (payload.tabs.some((t) => (t.value || '').length * 2 > SESS_MAX_BYTES)) return false;
    localStorage.setItem('mdv.session', JSON.stringify(payload));
    return true;
  } catch { return false; }   // cuota llena, modo privado, etc.
}
function saveSession() {
  sessTimer = null;
  const snap = sessionSnapshot();
  if (persistSession(snap)) return;
  // No caben los textos: se guardan las rutas y al reabrir se leen del archivo.
  snap.tabs.forEach((t) => { if (t.path) t.value = null; });
  if (persistSession(snap)) return;
  const lean = { active: snap.active, tabs: snap.tabs.filter((t) => t.path).slice(0, 10) };
  if (!persistSession(lean)) { try { localStorage.removeItem('mdv.session'); } catch {} }
}
function saveSessionLater() {
  if (restoring || !restoreOnStart()) return;
  clearTimeout(sessTimer);
  sessTimer = setTimeout(saveSession, 400);
}
async function fileContent(path) {
  try {
    const j = await (await fetch('/api/open', { method: 'POST', body: JSON.stringify({ path }) })).json();
    return j.error ? '' : j.content;
  } catch { return ''; }
}
async function restoreSession() {
  const s = store.get('session', null);
  if (!s || !Array.isArray(s.tabs) || !s.tabs.length) return 0;
  restoring = true;
  try {
    for (const d of s.tabs) {
      let value = d.value;
      if (value == null && d.path) value = await fileContent(d.path);
      const t = openTab({ name: d.name, path: d.path || null, content: value || '' });
      if (d.dirty) t.dirty = true;   // se reabre como «sin guardar»
      refreshTab(t);
    }
  } finally { restoring = false; }
  if (!S.tabs.length) return 0;
  const i = Math.min(Math.max(Number(s.active) || 0, 0), S.tabs.length - 1);
  setActive(S.tabs[i].id);
  return S.tabs.length;
}

/* ================= recientes ================= */
const recents = () => store.get('recents', []);
// Nombre de la carpeta inmediata de una ruta («a/b/c.md» -> «b»), o '' si no la hay
function folderOf(p) {
  if (!p) return '';
  const s = String(p).replace(/\\/g, '/');
  const dir = s.slice(0, s.lastIndexOf('/'));
  return dir.slice(dir.lastIndexOf('/') + 1);
}
function addRecent(t) {
  // Solo se guarda contenido para archivos SIN ruta (que no se pueden releer
  // del disco), y en tamaño limitado: antes cada reciente duplicaba el texto
  // completo del archivo en localStorage (hasta ~5 MB acumulados).
  let list = recents().filter((r) => (r.path || r.name) !== (t.path || t.name));
  const keep = !t.path && t.ta.value.length < 100000;
  list.unshift({ name: t.name, path: t.path || null, content: keep ? t.ta.value : '' });
  store.set('recents', list.slice(0, 8));
}
async function openRecent(r) {
  let content = r.content;
  if (r.path) {
    try {
      const res = await fetch('/api/open', { method: 'POST', body: JSON.stringify({ path: r.path }) });
      const j = await res.json(); if (!j.error) content = j.content;
    } catch {}
  }
  openTab({ name: r.name, path: r.path, content, mode: 'view' });
}
function renderWelcomeRecents() {
  const box = $('#wRecents'); const l = recents();
  box.innerHTML = l.length ? '<h4>Recientes</h4>' : '';
  l.slice(0, 5).forEach((r) => {
    const b = document.createElement('button');
    b.title = r.path || r.name;
    // «carpeta/archivo»: el nombre de la carpeta va amortiguado (muted)
    const folder = folderOf(r.path);
    if (folder) {
      const d = document.createElement('span'); d.className = 'r-dir'; d.textContent = folder + '/';
      b.append(d);
    }
    b.append(document.createTextNode(r.name));
    b.onclick = () => openRecent(r);
    box.append(b);
  });
}

/* ================= abrir / guardar ================= */
const PICKER_TYPES = [{ description: 'Markdown', accept: { 'text/markdown': ['.md', '.markdown', '.mdown'], 'text/plain': ['.txt'] } }];
async function openFiles() {
  if (native()) {
    try {
      const files = await native().open_dialog();
      (files || []).forEach((f) => { const t = openTab({ name: f.name, path: f.path, content: f.content }); addRecent(t); });
      if (files && files.length) setMode('view');
    } catch (e) { toast('No se pudo abrir: ' + e.message, 3500); }
    return;
  }
  if (window.showOpenFilePicker) {
    try {
      const hs = await showOpenFilePicker({ multiple: true, types: PICKER_TYPES });
      for (const h of hs) { const f = await h.getFile(); const t = openTab({ name: f.name, content: await f.text(), handle: h, mode: 'view' }); addRecent(t); }
      setMode('view', true);
    } catch (e) { if (e.name !== 'AbortError') fallbackPick(); }
  } else fallbackPick();
}
function fallbackPick() { $('#fileInput').click(); }
$('#fileInput').addEventListener('change', async (e) => {
  for (const f of e.target.files) { const t = openTab({ name: f.name, content: await f.text() }); addRecent(t); }
  e.target.value = '';
});
async function save(t = cur(), as = false) {
  if (!t) return false;
  const text = t.ta.value;
  try {
    if (!as && t.handle) {
      const w = await t.handle.createWritable(); await w.write(text); await w.close();
    } else if (!as && t.path) {
      const r = await fetch('/api/save', { method: 'POST', body: JSON.stringify({ path: t.path, content: text }) });
      const j = await r.json(); if (j.error) throw new Error(j.error);
    } else if (native()) {
      const r = await native().save_as(/\.(md|markdown|txt)$/i.test(t.name) ? t.name : t.name + '.md', text);
      if (!r) return false;
      if (r.error) throw new Error(r.error);
      t.path = r.path; t.handle = null; t.name = r.name;
    } else if (window.showSaveFilePicker) {
      const h = await showSaveFilePicker({ suggestedName: /\.(md|markdown|txt)$/i.test(t.name) ? t.name : t.name + '.md', types: PICKER_TYPES });
      const w = await h.createWritable(); await w.write(text); await w.close();
      t.handle = h; t.path = null; t.name = h.name;
    } else {
      const name = /\.(md|markdown|txt)$/i.test(t.name) ? t.name : t.name + '.md';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
      a.download = name; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      t.name = name;
    }
  } catch (e) {
    if (e.name === 'AbortError') return false;
    toast('No se pudo guardar: ' + e.message, 3500); return false;
  }
  t.dirty = false; refreshTab(t); refreshTitle(); addRecent(t); saveSessionLater();
  toast(`Guardado «${t.name}»`);
  return true;
}
function printDoc() {
  const t = cur(); if (!t) return;
  $('#printArea').innerHTML = mdToHtml(t.ta.value);
  rewriteImgs($('#printArea'), t);
  // window.print() bloquea hasta cerrar el diálogo; al terminar se libera el
  // HTML que no volverá a hacerse visible hasta la siguiente impresión.
  setTimeout(() => { window.print(); $('#printArea').innerHTML = ''; }, 50);
}

/* ================= modo / zoom ================= */
function setMode(m, silent) {
  S.mode = m; store.set('mode', m);
  el.panes.className = 'mode-' + m;
  document.querySelectorAll('#modeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  if (S.q) runSearch(true);
  else renderPreview();
}
function setZoom(z) {
  z = Math.max(50, Math.min(250, Math.round(z / 5) * 5));
  S.zoom = z; store.set('zoom', z);
  document.documentElement.style.setProperty('--zoom', z / 100);
  $('#stZoom').textContent = z + '%';
  document.querySelectorAll('.zoom-row input').forEach((i) => (i.value = z));
  document.querySelectorAll('.zoom-row output').forEach((o) => (o.textContent = z + '%'));
}
function syncScroll(t) {
  if (S.mode !== 'split' || t.id !== S.active) return;
  const a = t.ta, b = el.previewPane;
  const r = a.scrollTop / Math.max(1, a.scrollHeight - a.clientHeight);
  b.scrollTop = r * (b.scrollHeight - b.clientHeight);
}
function ensureEditable() { if (S.mode === 'view') setMode('split'); }

/* ================= estado ================= */
function updateStatus() {
  const t = cur();
  if (!t) return;
  const v = t.ta.value, p = t.ta.selectionStart || 0;
  // Contado sin copias intermedias: slice+split generaba un array por pulsación
  let ln = 1;
  for (let i = p - 1; i >= 0; i--) if (v.charCodeAt(i) === 10) ln++;
  const col = p - (v.lastIndexOf('\n', p - 1) + 1) + 1;
  $('#stPos').textContent = `Ln ${ln}, Col ${col}`;
  let w = 0, inW = false;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c === 32 || c === 9 || c === 10 || c === 13) inW = false;
    else if (!inW) { inW = true; w++; }
  }
  $('#stCount').textContent = `${w} palabra${w === 1 ? '' : 's'} · ${v.length} caracteres`;
}

/* ================= edición ================= */
const insert = (txt) => document.execCommand('insertText', false, txt);
function onEditorKey(e) {
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) { e.preventDefault(); insert('  '); }
  else if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
    const ta = e.target; if (ta.selectionStart !== ta.selectionEnd) return;
    const p = ta.selectionStart, ls = ta.value.lastIndexOf('\n', p - 1) + 1;
    const line = ta.value.slice(ls, p);
    const m = line.match(/^(\s*)([-*+]|\d+[.)])(\s+)(\[[ xX]\]\s+)?(.*)$/);
    if (m && p === ta.value.length || (m && ta.value[p] === '\n')) {
      e.preventDefault();
      if (!m[5]) { ta.setSelectionRange(ls, p); insert(''); return; } // línea vacía: salir de la lista
      let mark = m[2]; const n = parseInt(mark, 10);
      if (!isNaN(n)) mark = (n + 1) + mark.slice(String(n).length);
      insert('\n' + m[1] + mark + m[3] + (m[4] ? '[ ] ' : ''));
    }
  }
}
function wrapSel(b, a, ph) {
  const t = cur(); if (!t) return; ensureEditable();
  const ta = t.ta; ta.focus();
  const s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e);
  if (sel.length >= b.length + a.length && sel.startsWith(b) && sel.endsWith(a)) {
    const inner = sel.slice(b.length, sel.length - a.length);
    insert(inner); ta.setSelectionRange(s, s + inner.length); return;
  }
  // ya envuelto justo por fuera
  if (ta.value.slice(s - b.length, s) === b && ta.value.slice(e, e + a.length) === a && sel) {
    ta.setSelectionRange(s - b.length, e + a.length); insert(sel); ta.setSelectionRange(s - b.length, e - b.length); return;
  }
  const txt = sel || ph; insert(b + txt + a);
  ta.setSelectionRange(s + b.length, s + b.length + txt.length);
}
function linePrefix(kind) {
  const t = cur(); if (!t) return; ensureEditable();
  const ta = t.ta; ta.focus();
  const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
  const s0 = v.lastIndexOf('\n', s - 1) + 1; let e0 = v.indexOf('\n', e); if (e0 < 0) e0 = v.length;
  const lines = v.slice(s0, e0).split('\n');
  const isH = kind.startsWith('#');
  const rx = isH ? /^#{1,6}\s+/ : kind === 'ol' ? /^\d+[.)]\s+/ : kind === 'task' ? /^[-*+]\s+\[[ xX]\]\s+/ : kind === 'ul' ? /^[-*+]\s+(?!\[[ xX]\])/ : /^>\s?/;
  const pre = (i) => (isH ? kind + ' ' : kind === 'ol' ? `${i + 1}. ` : kind === 'task' ? '- [ ] ' : kind === 'ul' ? '- ' : '> ');
  const allHave = lines.every((l) => !l.trim() || (isH ? l.startsWith(kind + ' ') : rx.test(l)));
  const out = lines.map((l, i) => {
    if (!l.trim() && lines.length > 1) return l;
    const base = isH ? l.replace(/^#{1,6}\s+/, '') : l.replace(rx, '');
    return allHave ? base : pre(i) + base;
  }).join('\n');
  ta.setSelectionRange(s0, e0); insert(out);
  ta.setSelectionRange(s0, s0 + out.length);
}
function mdLink(img) {
  const t = cur(); if (!t) return; ensureEditable();
  const ta = t.ta; ta.focus();
  const s = ta.selectionStart, sel = ta.value.slice(s, ta.selectionEnd) || (img ? 'descripción' : 'texto');
  const url = 'https://';
  const out = `${img ? '!' : ''}[${sel}](${url})`;
  insert(out);
  const us = s + out.length - 1 - url.length;
  ta.setSelectionRange(us, us + url.length);
}
function blockInsert(txt, selectText) {
  const t = cur(); if (!t) return; ensureEditable();
  const ta = t.ta; ta.focus();
  const s = ta.selectionStart, v = ta.value;
  const pre = s === 0 || v[s - 1] === '\n' ? (s === 0 ? '' : (v[s - 2] === '\n' || s < 2 ? '' : '\n')) : '\n\n';
  const out = pre + txt + '\n';
  insert(out);
  if (selectText) { const i = out.indexOf(selectText); ta.setSelectionRange(s + i, s + i + selectText.length); }
}
const MD_TOOLS = [
  { t: 'Negrita (Ctrl+B)', i: 'bold', f: () => wrapSel('**', '**', 'negrita') },
  { t: 'Cursiva (Ctrl+I)', i: 'italic', f: () => wrapSel('*', '*', 'cursiva') },
  { t: 'Tachado', i: 'strike', f: () => wrapSel('~~', '~~', 'tachado') },
  'gap',
  { t: 'Título 1', h: 'H1', f: () => linePrefix('#') },
  { t: 'Título 2', h: 'H2', f: () => linePrefix('##') },
  { t: 'Título 3', h: 'H3', f: () => linePrefix('###') },
  'gap',
  { t: 'Lista', i: 'ul', f: () => linePrefix('ul') },
  { t: 'Lista numerada', i: 'ol', f: () => linePrefix('ol') },
  { t: 'Lista de tareas', i: 'task', f: () => linePrefix('task') },
  { t: 'Cita', i: 'quote', f: () => linePrefix('quote') },
  'gap',
  { t: 'Código en línea', i: 'code', f: () => wrapSel('`', '`', 'código') },
  { t: 'Bloque de código', i: 'codeblock', f: () => wrapSel('```\n', '\n```', 'código') },
  { t: 'Enlace (Ctrl+K)', i: 'link', f: () => mdLink(false) },
  { t: 'Imagen', i: 'image', f: () => mdLink(true) },
  { t: 'Tabla', i: 'table', f: () => blockInsert('| Columna 1 | Columna 2 |\n| --- | --- |\n| Dato | Dato |', 'Columna 1') },
  { t: 'Línea horizontal', i: 'hr', f: () => blockInsert('---') },
];
MD_TOOLS.forEach((d) => {
  if (d === 'gap') { const g = document.createElement('span'); g.className = 'gap'; el.mdtools.append(g); return; }
  const b = document.createElement('button');
  b.className = 'icon-btn' + (d.h ? ' h' : ''); b.title = d.t; b.setAttribute('aria-label', d.t);
  b.innerHTML = d.h || ic(I[d.i]);
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', d.f);
  el.mdtools.append(b);
});

/* acciones del menú Editar */
const A = {
  undo() { const t = cur(); if (!t) return; ensureEditable(); t.ta.focus(); document.execCommand('undo'); },
  redo() { const t = cur(); if (!t) return; ensureEditable(); t.ta.focus(); document.execCommand('redo'); },
  cut() { const t = cur(); if (!t) return; ensureEditable(); t.ta.focus(); if (t.ta.selectionStart === t.ta.selectionEnd) return toast('No hay texto seleccionado'); document.execCommand('cut'); },
  copy() {
    const t = cur(); if (!t) return;
    let txt = '';
    if (S.mode === 'view') txt = getSelection().toString();
    else txt = t.ta.value.slice(t.ta.selectionStart, t.ta.selectionEnd) || getSelection().toString();
    if (!txt) return toast('No hay texto seleccionado');
    navigator.clipboard?.writeText(txt).then(() => toast('Copiado')).catch(() => document.execCommand('copy'));
  },
  async paste() {
    const t = cur(); if (!t) return; ensureEditable(); t.ta.focus();
    try { insert(await navigator.clipboard.readText()); } catch { toast('El navegador bloqueó el pegado: usa Ctrl+V', 3000); }
  },
  del() { const t = cur(); if (!t) return; ensureEditable(); t.ta.focus(); document.execCommand(t.ta.selectionStart === t.ta.selectionEnd ? 'forwardDelete' : 'delete'); },
  all() {
    const t = cur(); if (!t) return;
    if (S.mode === 'view') { const r = document.createRange(); r.selectNodeContents(el.preview); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    else { t.ta.focus(); t.ta.select(); }
  },
};

/* ================= asociación de archivos ================= */
// Markcrow se registra en el registro de Windows como candidato a abrir .md.
// Marcarlo como predeterminado lo decide el usuario en «Abrir con», porque
// Windows firma esa elección con un hash que solo él puede poner.
async function associateDefault() {
  const api = native();
  try {
    const r = api
      ? await api.associate(false)
      : await (await fetch('/api/associate', { method: 'POST', body: '{}' })).json();
    if (!r.ok) return toast(r.error || 'No se pudo registrar Markcrow', 4000);
    toast('Markcrow disponible. Elige un .md → Abrir con → Elegir otra aplicación → Markcrow → «Establecer como predeterminada»', 7000);
  } catch (e) { toast('No se pudo registrar Markcrow: ' + e.message, 4000); }
}

/* ================= menús ================= */
const mi = (label, key, run, o = {}) => ({ label, key, run, ...o });
const SEP = 'sep';
const MENUS = {
  Archivo: () => {
    const has = !!cur(), rs = recents();
    return [
      mi('Nuevo', 'Alt+N', newFile),
      mi('Abrir…', 'Ctrl+O', openFiles),
      { label: 'Recientes', sub: rs.length ? [...rs.map((r) => mi(r.name, '', () => openRecent(r), { title: r.path || r.name, dir: folderOf(r.path) })), SEP, mi('Borrar recientes', '', () => { store.set('recents', []); renderWelcomeRecents(); })] : [{ note: 'Sin archivos recientes' }] },
      SEP,
      mi('Guardar', 'Ctrl+S', () => save(), { disabled: !has }),
      mi('Guardar como…', 'Ctrl+Mayús+S', () => save(cur(), true), { disabled: !has }),
      SEP,
      mi('Imprimir…', 'Ctrl+P', printDoc, { disabled: !has }),
      SEP,
      mi('Cerrar', 'Alt+W', () => closeTab(S.active), { disabled: !has }),
    ];
  },
  Editar: () => {
    const h = !!cur();
    return [
      mi('Deshacer', 'Ctrl+Z', A.undo, { disabled: !h }), mi('Rehacer', 'Ctrl+Y', A.redo, { disabled: !h }), SEP,
      mi('Cortar', 'Ctrl+X', A.cut, { disabled: !h }), mi('Copiar', 'Ctrl+C', A.copy, { disabled: !h }), mi('Pegar', 'Ctrl+V', A.paste, { disabled: !h }),
      mi('Eliminar', 'Supr', A.del, { disabled: !h }), SEP,
      mi('Seleccionar todo', 'Ctrl+A', A.all, { disabled: !h }),
    ];
  },
  Ver: () => [
    { zoom: true },
    mi('Restablecer zoom', 'Ctrl+0', () => setZoom(100), { keepOpen: true }),
    SEP,
    mi('Vista formateada', '', () => setMode('view'), { checked: S.mode === 'view' }),
    mi('Vista dividida', '', () => setMode('split'), { checked: S.mode === 'split' }),
    mi('Solo editor', '', () => setMode('edit'), { checked: S.mode === 'edit' }),
  ],
};
let openMenu = null;
function buildItems(items, menuEl) {
  const frag = document.createDocumentFragment();
  items.forEach((it) => {
    if (it === SEP) { const s = document.createElement('div'); s.className = 'dd-sep'; frag.append(s); return; }
    if (it.note) { const n = document.createElement('div'); n.className = 'mi-note'; n.textContent = it.note; frag.append(n); return; }
    if (it.zoom) {
      const r = document.createElement('div'); r.className = 'zoom-row';
      r.innerHTML = `<span>Zoom</span><input type="range" min="50" max="250" step="5" value="${S.zoom}" aria-label="Zoom"><output>${S.zoom}%</output>`;
      r.querySelector('input').addEventListener('input', (e) => setZoom(+e.target.value));
      frag.append(r); return;
    }
    if (it.sub) {
      const w = document.createElement('div'); w.className = 'sub-wrap';
      w.innerHTML = `<button class="mi"><span class="lbl">${esc(it.label)}</span><span class="chev">${ic(I.chevR)}</span></button><div class="submenu"></div>`;
      w.querySelector('.submenu').append(buildItems(it.sub, menuEl));
      frag.append(w); return;
    }
    const b = document.createElement('button');
    b.className = 'mi' + (it.disabled ? ' disabled' : ''); b.title = it.title || '';
    b.innerHTML = `${it.checked !== undefined ? `<span class="chk">${it.checked ? '✓' : ''}</span>` : ''}<span class="lbl">${it.dir ? `<span class="r-dir">${esc(it.dir)}/</span>` : ''}${esc(it.label)}</span>${it.key ? `<span class="key">${esc(it.key)}</span>` : ''}`;
    b.addEventListener('click', () => { if (it.disabled) return; if (!it.keepOpen) closeMenus(); it.run(); });
    frag.append(b);
  });
  return frag;
}
function openMenuByName(name, mEl) {
  closeMenus(true);
  const dd = mEl.querySelector('.dropdown'); dd.innerHTML = ''; dd.append(buildItems(MENUS[name](), mEl));
  mEl.classList.add('open'); openMenu = mEl;
}
function closeMenus() { document.querySelectorAll('.menu.open').forEach((m) => m.classList.remove('open')); openMenu = null; }
Object.keys(MENUS).forEach((name) => {
  const m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = `<button class="menu-btn">${name}</button><div class="dropdown"></div>`;
  const btn = m.querySelector('.menu-btn');
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  btn.addEventListener('click', () => { if (openMenu === m) closeMenus(); else openMenuByName(name, m); });
  btn.addEventListener('mouseenter', () => { if (openMenu && openMenu !== m) openMenuByName(name, m); });
  m.querySelector('.dropdown').addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  el.menus.append(m);
});
document.addEventListener('mousedown', (e) => { if (openMenu && !e.target.closest('.menu')) closeMenus(); });

/* ================= búsqueda / reemplazo ================= */
function srcMatches(t) {
  if (!S.q) return [];
  const r = [], re = new RegExp(searchSrc(), S.cs ? 'g' : 'gi');
  let m; while ((m = re.exec(t.ta.value)) !== null) { r.push(m.index); if (!m[0]) re.lastIndex++; }
  return r;
}
function updateCount(edit) {
  const t = cur();
  if (S.mode === 'edit' && t) S.total = srcMatches(t).length;
  if (!S.q || !t) S.total = 0;
  if (S.idx >= S.total) S.idx = Math.max(0, S.total - 1);
  el.count.textContent = `${S.total ? S.idx + 1 : 0}/${S.total}`;
}
function markCurrent(scroll) {
  const t = cur(); if (!t || !S.total) return;
  if (S.mode === 'edit') {
    const m = srcMatches(t)[S.idx]; if (m === undefined) return;
    const active = document.activeElement;
    t.ta.focus(); t.ta.setSelectionRange(m, m + S.q.length);
    if (active && active !== t.ta) active.focus({ preventScroll: true });
  } else {
    const marks = el.preview.querySelectorAll('mark.hit');
    marks.forEach((x) => x.classList.remove('cur'));
    const c = marks[S.idx]; if (!c) return;
    c.classList.add('cur'); if (scroll) c.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
  }
}
function runSearch(keep, scroll) {
  S.q = el.q.value;
  if (!keep) S.idx = 0;
  renderPreview(); updateCount();
  markCurrent(scroll);
}
function gotoMatch(dir) {
  if (!S.q) { el.q.focus(); return; }
  if (!S.total) return;
  S.idx = (S.idx + dir + S.total) % S.total;
  updateCount(); markCurrent(true);
}
function replaceOne() {
  const t = cur(); if (!t || !S.q) return;
  const ms = srcMatches(t); if (!ms.length) return toast('Sin coincidencias');
  const i = Math.min(S.idx, ms.length - 1), active = document.activeElement;
  t.ta.focus(); t.ta.setSelectionRange(ms[i], ms[i] + S.q.length); insert(el.repl.value);
  active?.focus(); runSearch(true, true);
}
function replaceAll() {
  const t = cur(); if (!t || !S.q) return;
  const n = srcMatches(t).length; if (!n) return toast('Sin coincidencias');
  const nv = t.ta.value.replace(new RegExp(searchSrc(), (S.cs ? '' : 'i') + 'g'), () => el.repl.value);
  const active = document.activeElement;
  t.ta.focus(); t.ta.select(); insert(nv); active?.focus();
  runSearch(false); toast(`${n} reemplazo${n === 1 ? '' : 's'}`);
}
function toggleRepl(force) {
  const open = force ?? !el.replWrap.classList.contains('open');
  el.replWrap.classList.toggle('open', open); $('#replToggle').classList.toggle('on', open);
}
el.q.addEventListener('input', () => runSearch(false, true));
el.q.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); gotoMatch(e.shiftKey ? -1 : 1); }
  if (e.key === 'Escape') { el.q.value = ''; runSearch(false); el.q.blur(); }
});
el.repl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.shiftKey ? replaceAll() : replaceOne(); } });
$('#prevBtn').onclick = () => gotoMatch(-1);
$('#nextBtn').onclick = () => gotoMatch(1);
$('#csBtn').onclick = (e) => { S.cs = !S.cs; e.currentTarget.classList.toggle('on', S.cs); runSearch(false, true); };
$('#wwBtn').onclick = (e) => { S.ww = !S.ww; e.currentTarget.classList.toggle('on', S.ww); runSearch(false, true); };
$('#replToggle').onclick = () => toggleRepl();
$('#replOne').onclick = replaceOne;
$('#replAll').onclick = replaceAll;

/* ================= tema ================= */
function applyTheme(t) {
  S.theme = t; document.documentElement.dataset.theme = t; store.set('theme', t);
  const b = $('#themeBtn'); b.innerHTML = ic(t === 'dark' ? I.sun : I.moon);
  b.title = t === 'dark' ? 'Tema claro' : 'Tema oscuro';
}
// vtBusy evita encadenar dos view-transitions: si se interrumpe una a mitad
// de la captura, el recorte circular se queda congelado y el fondo se queda
// con el color del tema anterior (el artefacto intermitente que se veía).
// Con la transición en curso, el siguiente clic aplica el tema en seco.
let vtBusy = false;
function toggleTheme(e) {
  const next = S.theme === 'dark' ? 'light' : 'dark';
  const b = $('#themeBtn'), r = b.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const done = () => { b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin'); };
  if (document.startViewTransition && !reduced && !vtBusy) {
    vtBusy = true;
    // vt-on congela las transiciones CSS de color: si corren en paralelo, la
    // captura de la view-transition congela bloques con colores a medio
    // cambiar y se ven «partes del Markdown» del tema anterior.
    document.documentElement.classList.add('vt-on');
    let vt;
    try {
      vt = document.startViewTransition(() => applyTheme(next));
    } catch {
      document.documentElement.classList.remove('vt-on');
      vtBusy = false; applyTheme(next); done(); return;
    }
    vt.ready.then(() => {
      const rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${rad}px at ${x}px ${y}px)`] },
        { duration: 550, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
    vt.finished.catch(() => {}).finally(() => {
      vtBusy = false;
      document.documentElement.classList.remove('vt-on');
    });
    done();
  } else { applyTheme(next); done(); }
}
$('#themeBtn').onclick = toggleTheme;

/* ================= configuración ================= */
const settingsOpen = () => $('#settings').classList.contains('show');
function renderSettings() {
  const on = restoreOnStart();
  $('#setRestore').setAttribute('aria-checked', String(on));
  // El registro de .md solo tiene sentido en Windows y solo desde el ejecutable;
  // si se pulsa sin ejecutable, associateDefault avisa con un toast.
  $('#setAssocRow').hidden = !S.windows;
  const saved = store.get('session', null);
  const n = on ? (Array.isArray(saved?.tabs) ? saved.tabs.length : 0) : 0;
  $('#setNote').textContent = !on
    ? 'Markcrow abrirá sin pestañas.'
    : n ? `Se restaurarán ${n} pestaña${n === 1 ? '' : 's'} al abrir Markcrow.`
        : 'Aún no hay pestañas guardadas.';
}
function openSettings() { renderSettings(); $('#settings').classList.add('show'); $('#settings').setAttribute('aria-hidden', 'false'); $('#setClose').focus(); }
function closeSettings() { $('#settings').classList.remove('show'); $('#settings').setAttribute('aria-hidden', 'true'); }
function setRestore(v) {
  store.set('restoreTabs', v);
  if (!v) {   // desactivado: se abren siempre de cero
    clearTimeout(sessTimer); sessTimer = null;
    try { localStorage.removeItem('mdv.session'); } catch {}
  } else if (!sessTimer) saveSessionLater();
  renderSettings();
  toast(v ? 'Al abrir Markcrow se restaurarán tus pestañas' : 'Markcrow abrirá sin pestañas');
}
$('#settingsBtn').innerHTML = ic(I.settings);
$('#settingsBtn').onclick = () => (settingsOpen() ? closeSettings() : openSettings());
$('#setClose').onclick = closeSettings;
$('#setRestore').onclick = () => setRestore(!restoreOnStart());
$('#setAssoc').onclick = associateDefault;
$('#settings').addEventListener('click', (e) => { if (e.target.id === 'settings') closeSettings(); });
$('#settings').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeSettings(); } });

/* ================= arrastrar y soltar ================= */
let dragN = 0;
addEventListener('dragenter', (e) => { if (e.dataTransfer?.types?.includes('Files')) { dragN++; $('#dropOverlay').classList.add('show'); } });
addEventListener('dragleave', () => { dragN = Math.max(0, dragN - 1); if (!dragN) $('#dropOverlay').classList.remove('show'); });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => {
  e.preventDefault(); dragN = 0; $('#dropOverlay').classList.remove('show');
  const items = [...(e.dataTransfer?.items || [])].filter((i) => i.kind === 'file');
  const jobs = items.map((i) => ({ file: i.getAsFile(), h: i.getAsFileSystemHandle ? i.getAsFileSystemHandle().catch(() => null) : null }));
  for (const j of jobs) {
    if (!j.file) continue;
    const h = j.h ? await j.h : null;
    const t = openTab({ name: j.file.name, path: j.file.pywebviewFullPath || null, content: await j.file.text(), handle: h && h.kind === 'file' ? h : null, mode: 'view' }); addRecent(t);
  }
});

/* ================= atajos de teclado ================= */
addEventListener('keydown', (e) => {
  const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (e.key === 'Escape') { closeMenus(); if (settingsOpen()) closeSettings(); return; }
  if (c && k === 's') { e.preventDefault(); save(cur(), e.shiftKey); }
  else if (c && k === 'o') { e.preventDefault(); openFiles(); }
  else if (c && k === 'p') { e.preventDefault(); printDoc(); }
  else if (c && k === 'f') { e.preventDefault(); if (cur()) { el.q.focus(); el.q.select(); } }
  else if (c && k === 'h') { e.preventDefault(); if (cur()) { toggleRepl(true); setTimeout(() => el.repl.focus(), 60); } }
  else if (c && k === '0') { e.preventDefault(); setZoom(100); }
  else if (c && (k === '+' || k === '=')) { e.preventDefault(); setZoom(S.zoom + 10); }
  else if (c && k === '-') { e.preventDefault(); setZoom(S.zoom - 10); }
  else if (e.altKey && k === 'n') { e.preventDefault(); newFile(); }
  else if (e.altKey && k === 'w') { e.preventDefault(); closeTab(S.active); }
  else if (e.key === 'F3') { e.preventDefault(); gotoMatch(e.shiftKey ? -1 : 1); }
  else if (c && k === 'b' && document.activeElement?.classList.contains('ed')) { e.preventDefault(); MD_TOOLS[0].f(); }
  else if (c && k === 'i' && document.activeElement?.classList.contains('ed')) { e.preventDefault(); MD_TOOLS[1].f(); }
  else if (c && k === 'k' && document.activeElement?.classList.contains('ed')) { e.preventDefault(); mdLink(false); }
});
addEventListener('wheel', (e) => { if (e.ctrlKey && cur()) { e.preventDefault(); setZoom(S.zoom + (e.deltaY < 0 ? 10 : -10)); } }, { passive: false });
window.__mdvDirty = () => S.tabs.some(dirty);
// Enlaces http(s): se abren en el navegador del sistema, no dentro de la ventana de la app
addEventListener('click', (e) => {
  // Cualquier enlace externo fuera de la vista previa (p. ej. el perfil de
  // GitHub en Configuración) se manda al navegador del sistema: si no,
  // sustituiría la página de la app dentro de su propia ventana.
  const a = e.target.closest('a[href]');
  if (!a || a.closest('#preview')) return;
  if (!/^https?:/i.test(a.getAttribute('href') || '')) return;
  e.preventDefault();
  fetch('/api/external', { method: 'POST', body: JSON.stringify({ url: a.href }) }).catch(() => {});
}, true);
el.preview.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || !S.external || !/^https?:/i.test(a.getAttribute('href') || '')) return;
  e.preventDefault();
  fetch('/api/external', { method: 'POST', body: JSON.stringify({ url: a.href }) }).catch(() => {});
});
addEventListener('beforeunload', (e) => { if (S.tabs.some(dirty)) { e.preventDefault(); e.returnValue = ''; } });
// Al irse, no queda margen para el debounce: se vuelca la sesión ya.
addEventListener('pagehide', () => { if (restoreOnStart()) saveSession(); });

/* ================= inicio ================= */
$('#newTabBtn').innerHTML = ic(I.plus);
$('#searchIcon').innerHTML = ic(I.search);
$('#prevBtn').innerHTML = ic(I.up);
$('#nextBtn').innerHTML = ic(I.down);
$('#replToggle').innerHTML = ic(I.down);
$('#wwBtn').innerHTML = ic(I.wholeWord);
$('#replOne').insertAdjacentHTML('afterbegin', ic(I.replace));
$('#replAll').insertAdjacentHTML('afterbegin', ic(I.replaceAll));
$('#newTabBtn').onclick = newFile;
$('#wOpen').onclick = openFiles;
$('#wNew').onclick = newFile;
$('#stZoom').onclick = () => setZoom(100);
document.querySelectorAll('#modeSeg button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
applyTheme(S.theme);
setZoom(S.zoom);
setMode(S.mode);
renderWelcomeRecents();

(async () => {
  try {
    const r = await fetch('/api/initial'); const j = await r.json();
    S.external = !!j.window;
    S.windows = !!j.windows;
    j.files.forEach((f) => { const t = openTab({ name: f.name, path: f.path, content: f.content }); addRecent(t); });
    if (j.files.length) setMode('view');
    else if (restoreOnStart()) await restoreSession();
  } catch {}
  document.body.classList.toggle('empty', !S.tabs.length);
})();

/* ================= archivos de otra instancia ================= */
// Si Markcrow ya estaba abierto y se abren .md desde fuera (doble clic, CLI),
// el proceso nuevo manda las RUTAS a la instancia viva; aquí se recogen y se
// abren como pestañas. El contenido se pide por /api/open (POST) en vez de
// recibirlo en el GET, para no exponer texto de archivos a peticiones ajenas.
let polling = false;
async function pollExternalFiles() {
  if (polling || document.hidden) return;
  polling = true;
  try {
    const j = await (await fetch('/api/pending')).json();
    let any = false;
    for (const p of j.files || []) {
      if (S.tabs.some((t) => t.path === p)) continue;   // ya abierta
      let content;
      try { content = (await (await fetch('/api/open', { method: 'POST', body: JSON.stringify({ path: p }) })).json()).content; }
      catch { continue; }
      if (content === undefined) continue;              // el archivo ya no existe
      const t = openTab({ name: p.split(/[\\/]/).pop() || p, path: p, content });
      addRecent(t);
      any = true;
    }
    if (any) setMode('view');
  } catch {}
  polling = false;
}
setInterval(pollExternalFiles, 1500);
})();
