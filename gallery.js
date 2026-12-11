/* NAZATIAN — স্থানীয় স্টোরেজ (IndexedDB/LocalStorage) ও আমার গ্যালারি। সব ডেটা শুধু এই ডিভাইসে থাকে। */
/* NAZATIAN — IndexedDB (cards + results) and LocalStorage (preferences). All data stays on this device. */
const DB_NAME = 'nazatian', DB_VER = 1;
let dbp;

function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('IndexedDB unavailable'));
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('cards')) d.createObjectStore('cards', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('results')) d.createObjectStore('results', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
function tx(store, mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, mode), s = t.objectStore(store);
    const req = fn(s);
    t.oncomplete = () => res(req && req.result);
    t.onerror = t.onabort = () => rej(t.error || new Error('Storage error'));
  }));
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const byDateDesc = (a, b) => b.date - a.date;

export const Store = {
  newId,
  async saveCard(card) { card.id = card.id || newId(); await tx('cards', 'readwrite', s => s.put(card)); return card.id; },
  async cards() { return ((await tx('cards', 'readonly', s => s.getAll())) || []).sort(byDateDesc); },
  deleteCard: id => tx('cards', 'readwrite', s => s.delete(id)),
  async saveResult(r) { r.id = r.id || newId(); await tx('results', 'readwrite', s => s.put(r)); return r.id; },
  async results() { return ((await tx('results', 'readonly', s => s.getAll())) || []).sort(byDateDesc); },
  deleteResult: id => tx('results', 'readwrite', s => s.delete(id)),
  async clearAll() { await tx('cards', 'readwrite', s => s.clear()); await tx('results', 'readwrite', s => s.clear()); },
  async usage() {
    try { const e = await navigator.storage.estimate(); return e; } catch { return null; }
  }
};

const P = 'nazatian.';
export const Prefs = {
  get(k, d = null) { try { const v = localStorage.getItem(P + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* ignore */ } },
  remove(k) { try { localStorage.removeItem(P + k); } catch { /* ignore */ } }
};

/* NAZATIAN — My Gallery view */

const fmt = ts => new Date(ts).toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' });

export async function renderGallery(root, { onNew, ask, toast, download }) {
  let cards = [], results = [];
  try { [cards, results] = await Promise.all([Store.cards(), Store.results()]); }
  catch { root.innerHTML = '<div class="empty"><h2>স্টোরেজ পাওয়া যায়নি</h2><p>এই ব্রাউজারে লোকাল স্টোরেজ বন্ধ থাকতে পারে (যেমন প্রাইভেট মোড)।</p></div>'; return; }

  if (!cards.length && !results.length) {
    root.innerHTML = `<div class="empty">
      <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#16834A" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 9"/></svg>
      <h2>এখনও কোনো কার্ড সংরক্ষিত নেই</h2>
      <p>মূল্যায়ন শেষ করে ফলাফল কার্ড সংরক্ষণ করলে এখানে দেখতে পাবেন।</p>
      <button class="btn primary" data-act="new">মূল্যায়ন শুরু করুন</button></div>`;
    root.querySelector('[data-act=new]').onclick = onNew; return;
  }

  root.innerHTML = `
    <p class="note">কার্ডগুলো শুধু এই ডিভাইসের ব্রাউজারে সংরক্ষিত—কোনো সার্ভারে আপলোড হয় না। ব্রাউজার ডেটা মুছলে বা ডিভাইস বদলালে এগুলো থাকবে না।</p>
    <div class="grid">${cards.map(c => `
      <figure class="thumb" data-id="${c.id}">
        <img alt="${c.percent}% ফলাফল কার্ড" loading="lazy">
        <figcaption><b>${c.percent}%</b><span>${fmt(c.date)}</span></figcaption>
        <div class="row"><button class="btn small" data-act="view">দেখুন</button><button class="btn small" data-act="dl">ডাউনলোড</button><button class="btn small danger" data-act="del">মুছুন</button></div>
      </figure>`).join('')}</div>
    <h2 class="sec">আগের ফলাফল</h2>
    <ul class="hist">${results.map(r => `<li data-id="${r.id}"><div><b>${r.percent}%</b> <span>${r.label.bn}</span><small>${fmt(r.date)}</small></div><button class="icon" data-act="delr" aria-label="মুছুন">✕</button></li>`).join('') || '<li class="muted">কোনো ফলাফল নেই।</li>'}</ul>`;

  const urls = [];
  cards.forEach(c => {
    const el = root.querySelector(`.thumb[data-id="${c.id}"]`);
    const u = URL.createObjectURL(c.blob); urls.push(u);
    el.querySelector('img').src = u;
    el.querySelector('[data-act=view]').onclick = () => ask({ title: `${c.percent}% — ${fmt(c.date)}`, html: `<img class="preview" src="${u}" alt="">`, ok: 'বন্ধ করুন', hideCancel: true });
    el.querySelector('[data-act=dl]').onclick = () => download(c.blob, c.fileName);
    el.querySelector('[data-act=del]').onclick = async () => {
      if (await ask({ title: 'কার্ডটি মুছবেন?', text: 'এই কার্ডটি এই ডিভাইস থেকে স্থায়ীভাবে মুছে যাবে।', ok: 'মুছুন', danger: true })) {
        await Store.deleteCard(c.id); toast('কার্ড মুছে ফেলা হয়েছে'); urls.forEach(URL.revokeObjectURL); renderGallery(root, { onNew, ask, toast, download });
      }
    };
  });
  root.querySelectorAll('[data-act=delr]').forEach(b => b.onclick = async () => {
    await Store.deleteResult(b.closest('li').dataset.id); toast('ফলাফল মুছে ফেলা হয়েছে'); renderGallery(root, { onNew, ask, toast, download });
  });
}
