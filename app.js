/* NAZATIAN — app controller: routing, assessment, result, photo, saving, stats. */
import { QUESTIONS, CATEGORIES } from './questions.js';
import { calculate, labelFor, NA } from './scoring.js';
import { renderCard, cardFileName } from './result-card.js';
import { Store, Prefs, renderGallery } from './gallery.js';

const $ = (s, r = document) => r.querySelector(s);
const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LETTERS = ['ক', 'খ', 'গ', 'ঘ'];
const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const TOTAL = QUESTIONS.length;

// পুরনো সংস্করণের সংরক্ষিত অবস্থা থাকলে পরিষ্কার করা (ক্র্যাশ এড়াতে)
if (Prefs.get('v') !== 2) { ['answers', 'idx', 'order', 'lastResult'].forEach(k => Prefs.remove(k)); Prefs.set('v', 2); }

const state = {
  answers: Prefs.get('answers', Array(TOTAL).fill(null)),
  idx: Prefs.get('idx', 0),
  order: Prefs.get('order', null),
  result: Prefs.get('lastResult', null),
  photo: null, original: null, name: '', cardUrl: null, renderToken: 0
};
if (!Array.isArray(state.answers) || state.answers.length !== TOTAL) state.answers = Array(TOTAL).fill(null);
const validOrder = o => Array.isArray(o) && o.length === TOTAL && new Set(o).size === TOTAL && o.every(n => Number.isInteger(n) && n >= 0 && n < TOTAL);
if (!validOrder(state.order)) state.order = shuffle([...Array(TOTAL).keys()]);
if (!(state.idx >= 0 && state.idx < TOTAL)) state.idx = 0;
const saveProgress = () => { Prefs.set('answers', state.answers); Prefs.set('idx', state.idx); Prefs.set('order', state.order); };
const resetQuiz = () => { state.answers = Array(TOTAL).fill(null); state.idx = 0; state.order = shuffle([...Array(TOTAL).keys()]); saveProgress(); };

/* ---------- UI helpers ---------- */
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}
function ask({ title, text = '', html = '', ok = 'ঠিক আছে', danger = false, hideCancel = false }) {
  const d = $('#dlg');
  $('#dlgTitle').textContent = title;
  $('#dlgBody').innerHTML = html || `<p>${esc(text)}</p>`;
  const okBtn = $('#dlgOk'); okBtn.textContent = ok; okBtn.className = 'btn ' + (danger ? 'danger-fill' : 'primary');
  $('#dlgCancel').hidden = hideCancel;
  return new Promise(res => {
    d.addEventListener('close', () => res(d.returnValue === 'ok'), { once: true });
    d.returnValue = 'cancel'; d.showModal();
  });
}
function download(blob, name) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}

/* ---------- Router ---------- */
const VIEWS = ['home', 'assessment', 'result', 'gallery', 'about'];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  VIEWS.forEach(id => { $('#' + id).hidden = id !== v; });
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === v));
  window.scrollTo(0, 0);
  const el = $('#' + v); el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
  if (v === 'assessment') renderQuiz();
  if (v === 'result') renderResult();
  if (v === 'gallery') renderGallery($('#galleryBox'), { onNew: startFresh, ask, toast, download });
  if (v === 'home') updateHome();
}
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
window.addEventListener('hashchange', route);

/* ---------- Home ---------- */
function updateHome() {
  const n = state.answers.filter(a => a !== null).length;
  $('#startBtn').textContent = n > 0 && n < TOTAL ? `চালিয়ে যান (${bn(n)}/${bn(TOTAL)})` : 'শুরু করুন';
}
async function startFresh() { resetQuiz(); go('assessment'); }
$('#qCount').textContent = bn(TOTAL);
$('#startBtn').onclick = () => {
  const n = state.answers.filter(a => a !== null).length;
  if (n === TOTAL) resetQuiz();
  go('assessment');
};

/* ---------- Assessment ---------- */
function renderQuiz() {
  const box = $('#quiz'), i = state.idx, qi = state.order[i], q = QUESTIONS[qi], cur = state.answers[qi];
  const cat = CATEGORIES.find(c => c.id === q.cat).name;
  const opts = q.na ? [...q.options, 'প্রযোজ্য নয় (আমার ক্ষেত্রে খাটে না)'] : q.options;
  box.innerHTML = `
    <div class="quiz-head">
      <div class="progress-row"><span class="count">${bn(pad(i + 1))}/${bn(pad(TOTAL))}</span><button class="link" id="restart">নতুন করে শুরু</button></div>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${TOTAL}" aria-valuenow="${i + 1}"><i style="width:${((i + 1) / TOTAL) * 100}%"></i></div>
    </div>
    <div class="q-card slide">
      <span class="chip">${esc(cat)}</span>
      <h2 class="q-text">${esc(q.text)}</h2>
      <div class="opts" role="radiogroup" aria-label="উত্তর বেছে নিন">
        ${opts.map((o, k) => `<button class="opt${k === NA ? ' na' : ''}${cur === k ? ' sel' : ''}" role="radio" aria-checked="${cur === k}" data-k="${k}"><b>${k === NA ? '–' : LETTERS[k]}</b><span>${esc(o)}</span></button>`).join('')}
      </div>
    </div>
    <div class="quiz-nav">
      <button class="btn" id="prev" ${i === 0 ? 'disabled' : ''}>আগের প্রশ্ন</button>
      <button class="btn primary" id="next" ${cur === null ? 'disabled' : ''}>${i === TOTAL - 1 ? 'ফলাফল দেখুন' : 'পরের প্রশ্ন'}</button>
    </div>`;
  box.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    state.answers[qi] = +b.dataset.k; saveProgress();
    box.querySelectorAll('.opt').forEach(x => { const s = x === b; x.classList.toggle('sel', s); x.setAttribute('aria-checked', s); });
    $('#next').disabled = false;
  });
  $('#prev').onclick = () => { if (state.idx > 0) { state.idx--; saveProgress(); renderQuiz(); } };
  $('#next').onclick = () => (i === TOTAL - 1 ? finish() : (state.idx++, saveProgress(), renderQuiz()));
  $('#restart').onclick = async () => {
    if (await ask({ title: 'নতুন করে শুরু করবেন?', text: 'এখন পর্যন্ত দেওয়া সব উত্তর মুছে যাবে এবং প্রশ্নের ক্রম নতুন করে সাজানো হবে।', ok: 'হ্যাঁ, শুরু করুন', danger: true })) startFresh();
  };
}
async function finish() {
  if (state.answers.some(a => a === null)) { toast('সব প্রশ্নের উত্তর দিন'); return; }
  const r = calculate(state.answers);
  state.result = { id: Store.newId(), date: Date.now(), percent: r.percent, label: { bn: r.label.bn, tag: r.label.tag }, strongest: r.strongest, weakest: r.weakest, categories: r.categories };
  Prefs.set('lastResult', state.result);
  try { await Store.saveResult({ ...state.result }); } catch { /* history is optional */ }
  resetQuiz();
  go('result');
}

/* ---------- Result ---------- */
function renderResult() {
  const box = $('#resultBox'), r = state.result;
  if (!r) {
    box.innerHTML = `<div class="empty"><h2>এখনও কোনো ফলাফল নেই</h2><p>ফলাফল দেখতে আগে প্রশ্নগুলোর উত্তর দিন।</p><button class="btn primary" id="goQuiz">শুরু করুন</button></div>`;
    $('#goQuiz').onclick = () => go('assessment'); return;
  }
  const lab = labelFor(r.percent), st = r.strongest, wk = r.weakest, CIRC = 2 * Math.PI * 70;
  const same = st && wk && st.score === wk.score;
  box.innerHTML = `
    <div class="res-hero">
      <div class="ring"><svg viewBox="0 0 160 160"><circle cx="80" cy="80" r="70" class="track"/><circle cx="80" cy="80" r="70" class="prog" id="ringP" stroke-dasharray="${CIRC}" stroke-dashoffset="${CIRC}"/></svg><div class="ring-num"><span id="pctNum">০</span><small>%</small></div></div>
      <h1 class="res-title">${esc(lab.bn)}</h1>
      <p class="res-desc">${esc(lab.desc)}</p>
    </div>
    <div class="two">
      <div class="card"><h3>সবচেয়ে শক্তিশালী দিক</h3>${st ? `<p class="big-cat"><span>${esc(st.name)}</span><b>${bn(st.score)}%</b></p>` : '<p class="muted">তথ্য নেই</p>'}</div>
      <div class="card"><h3>সবচেয়ে দুর্বল দিক</h3>${wk ? (same ? '<p class="muted">সব দিকেই সমান তালে চলছেন!</p>' : `<p class="big-cat weak"><span>${esc(wk.name)}</span><b>${bn(wk.score)}%</b></p>`) : '<p class="muted">তথ্য নেই</p>'}</div>
    </div>
    <div class="card">
      <h3>আপনার রেজাল্ট কার্ড</h3>
      <label class="field"><span>কার্ডে নাম (ঐচ্ছিক)</span><input id="nameIn" type="text" maxlength="40" placeholder="আপনার নাম" value="${esc(state.name)}" autocomplete="name"></label>
      <div class="photo-row">
        <button class="btn" id="upGallery">গ্যালারি থেকে ছবি দিন</button>
        <button class="btn" id="upCamera">ক্যামেরা</button>
        <button class="btn" id="editPhoto" ${state.original ? '' : 'hidden'}>ছবি পরিবর্তন করুন</button>
        <button class="btn link-danger" id="rmPhoto" ${state.photo ? '' : 'hidden'}>ছবি সরান</button>
      </div>
      <p class="note">JPG, PNG বা WebP। ছবি শুধু আপনার ব্রাউজারে প্রক্রিয়া হয়—কোথাও আপলোড হয় না।</p>
      <div class="card-preview"><img id="cardImg" alt="আপনার ফলাফল কার্ড" width="1080" height="1350"><div class="spin" id="cardSpin"></div></div>
      <div class="actions">
        <button class="btn primary" id="saveBtn">গ্যালারিতে সেভ করুন</button>
        <button class="btn" id="shareBtn">শেয়ার করুন</button>
      </div>
      <button class="btn link-danger wide" id="again">আবার দিন</button>
    </div>
    <p class="note center">এটি শুধু মজার ছলে তৈরি। কোনো প্রতিষ্ঠানের অফিসিয়াল মূল্যায়ন বা সনদ নয়।</p>`;

  const target = r.percent, ring = $('#ringP'), num = $('#pctNum'), t0 = performance.now();
  const dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100;
  const tick = now => {
    const p = dur ? Math.min(1, (now - t0) / dur) : 1, e = 1 - Math.pow(1 - p, 3);
    ring.style.strokeDashoffset = CIRC * (1 - (target / 100) * e); num.textContent = bn(Math.round(target * e));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  $('#nameIn').oninput = e => { state.name = e.target.value.trim(); clearTimeout(renderResult.t); renderResult.t = setTimeout(refreshCard, 350); };
  $('#upGallery').onclick = () => $('#fileGallery').click();
  $('#upCamera').onclick = () => $('#fileCamera').click();
  $('#editPhoto').onclick = () => openCropper(state.original);
  $('#rmPhoto').onclick = () => { state.photo = null; state.original = null; renderResult(); };
  $('#saveBtn').onclick = saveCard;
  $('#shareBtn').onclick = shareCard;
  $('#again').onclick = async () => { if (await ask({ title: 'আবার দেবেন?', text: 'নতুন করে প্রশ্ন শুরু হবে। আগের ফলাফল গ্যালারির ইতিহাসে থাকবে।', ok: 'শুরু করুন' })) startFresh(); };
  refreshCard();
}

const cardData = () => ({ percent: state.result.percent, label: state.result.label, name: state.name, photo: state.photo, date: new Date(state.result.date) });
async function refreshCard() {
  const token = ++state.renderToken, img = $('#cardImg'), spin = $('#cardSpin');
  if (!img || !state.result) return;
  spin.hidden = false;
  try {
    const blob = await renderCard(cardData());
    if (token !== state.renderToken || !$('#cardImg')) return;
    if (state.cardUrl) URL.revokeObjectURL(state.cardUrl);
    state.cardUrl = URL.createObjectURL(blob); img.src = state.cardUrl;
  } catch (e) { console.error(e); toast('কার্ড তৈরি করা যায়নি। আবার চেষ্টা করুন।'); }
  finally { if (token === state.renderToken && spin) spin.hidden = true; }
}

async function makeBlob() { return renderCard(cardData()); }
async function saveCard() {
  if (!Prefs.get('consent')) {
    const ok = await ask({ title: 'এই ডিভাইসে সংরক্ষণ', text: 'কার্ডটি আপনার ব্রাউজারের লোকাল স্টোরেজে (IndexedDB) রাখা হবে এবং ডাউনলোড হবে। কিছুই কোনো সার্ভারে যাবে না। ব্রাউজার ডেটা মুছলে বা ডিভাইস বদলালে এটি আর থাকবে না।', ok: 'সম্মত, সংরক্ষণ করুন' });
    if (!ok) return; Prefs.set('consent', true);
  }
  const btn = $('#saveBtn'); btn.disabled = true;
  try {
    const blob = await makeBlob(), fileName = cardFileName(state.result.percent, new Date());
    let stored = true;
    try { await Store.saveCard({ blob, percent: state.result.percent, date: Date.now(), fileName }); }
    catch { stored = false; }
    download(blob, fileName);
    toast(stored ? 'সংরক্ষিত হয়েছে। ডাউনলোড ফোল্ডার/গ্যালারিতে দেখুন।' : 'ডাউনলোড হয়েছে, তবে গ্যালারিতে সংরক্ষণ করা যায়নি (স্টোরেজ সমস্যা)।');
  } catch (e) { console.error(e); toast('সংরক্ষণ ব্যর্থ হয়েছে। আবার চেষ্টা করুন।'); }
  finally { btn.disabled = false; }
}
async function shareCard() {
  try {
    const blob = await makeBlob(), name = cardFileName(state.result.percent), file = new File([blob], name, { type: 'image/png' });
    const text = `আমি ${bn(state.result.percent)}% নাজাতিয়ান! আপনি কত টুকু নাজাতিয়ান? #NAZATIAN`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text, title: 'আপনি কত টুকু নাজাতিয়ান ?' }); return;
    }
    download(blob, name);
    try { await navigator.clipboard.writeText(text); toast('শেয়ার সমর্থিত নয়—ছবি ডাউনলোড হয়েছে, লেখাটি কপি হয়েছে।'); }
    catch { toast('শেয়ার সমর্থিত নয়—ছবি ডাউনলোড হয়েছে। এখন নিজে শেয়ার করুন।'); }
  } catch (e) { if (e && e.name === 'AbortError') return; console.error(e); toast('শেয়ার করা যায়নি। আবার চেষ্টা করুন।'); }
}

/* ---------- Photo upload + crop ---------- */
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
function onFile(e) {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  if (!OK_TYPES.includes(f.type)) { toast('শুধু JPG, PNG বা WebP ছবি দিন'); return; }
  state.original = f; openCropper(f);
}
$('#fileGallery').onchange = onFile; $('#fileCamera').onchange = onFile;

const crop = { img: null, s: 1, base: 1, x: 0, y: 0 };
const cv = $('#cropCv'), cctx = cv.getContext('2d'), V = 560;
function clamp() {
  const w = crop.img.width * crop.s, h = crop.img.height * crop.s;
  crop.x = Math.min(0, Math.max(V - w, crop.x)); crop.y = Math.min(0, Math.max(V - h, crop.y));
}
function drawCrop() {
  clamp(); cctx.fillStyle = '#fff'; cctx.fillRect(0, 0, V, V);
  cctx.drawImage(crop.img, crop.x, crop.y, crop.img.width * crop.s, crop.img.height * crop.s);
}
async function openCropper(file) {
  const url = URL.createObjectURL(file);
  try {
    crop.img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  } catch { toast('ছবিটি পড়া যায়নি'); URL.revokeObjectURL(url); return; }
  crop.base = V / Math.min(crop.img.width, crop.img.height); crop.s = crop.base;
  crop.x = (V - crop.img.width * crop.s) / 2; crop.y = (V - crop.img.height * crop.s) / 2;
  $('#zoom').value = 1; drawCrop(); $('#cropDlg').showModal();
  crop.url = url;
}
$('#zoom').oninput = e => {
  const cx = V / 2, cy = V / 2, old = crop.s; crop.s = crop.base * +e.target.value;
  crop.x = cx - (cx - crop.x) * (crop.s / old); crop.y = cy - (cy - crop.y) * (crop.s / old); drawCrop();
};
let drag = null;
cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, ox: crop.x, oy: crop.y }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => {
  if (!drag) return; const k = V / cv.getBoundingClientRect().width;
  crop.x = drag.ox + (e.clientX - drag.x) * k; crop.y = drag.oy + (e.clientY - drag.y) * k; drawCrop();
});
['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { drag = null; }));
const closeCrop = () => { $('#cropDlg').close(); if (crop.url) URL.revokeObjectURL(crop.url); crop.url = null; };
$('#cropCancel').onclick = () => { closeCrop(); if (!state.photo) state.original = null; };
$('#cropOk').onclick = () => {
  const out = document.createElement('canvas'); out.width = out.height = 640;
  out.getContext('2d').drawImage(cv, 0, 0, 640, 640);
  state.photo = out.toDataURL('image/jpeg', 0.92); closeCrop(); renderResult();
};

$('#wipeBtn').onclick = async () => {
  if (await ask({ title: 'সব ডেটা মুছবেন?', text: 'সংরক্ষিত কার্ড, ফলাফলের ইতিহাস ও চলমান উত্তর এই ডিভাইস থেকে মুছে যাবে।', ok: 'সব মুছুন', danger: true })) {
    try { await Store.clearAll(); } catch { /* ignore */ }
    ['answers', 'idx', 'order', 'lastResult', 'consent'].forEach(k => Prefs.remove(k));
    state.result = null; state.photo = null; state.original = null; state.name = '';
    toast('সব ডেটা মুছে ফেলা হয়েছে'); resetQuiz();
  }
};

route();
