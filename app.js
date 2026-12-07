/* ختمة — core: state, helpers, router, home, stats, settings */
'use strict';

const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/[0-9]/g, d => AR[+d]);
const juzN = n => n === 1 ? 'جزء واحد' : n === 2 ? 'جزءان' : ar(n) + ' أجزاء';
const pageN = n => n === 1 ? 'صفحة واحدة' : n === 2 ? 'صفحتان' : ar(n) + ' صفحات';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const TZ = 'Africa/Cairo';
const fmtDay = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
const fmtShort = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', timeZone: TZ });
const dayKey = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1, d + n)); return dt.toISOString().slice(0, 10); };

/* ---------- state ---------- */
const DEFAULT_STATE = () => ({
  name: 'حازم',
  goalPages: 20,
  lastPage: 1,
  bookmark: null,
  night: false,
  read: {},            // 'YYYY-MM-DD': [pages]
  juzDone: [],         // completed juz numbers
  khatmas: [],
  createdAt: dayKey(),
});

let S = null;
function load() {
  try { S = Object.assign(DEFAULT_STATE(), JSON.parse(localStorage.getItem('khatma.v1') || '{}')); }
  catch (e) { S = DEFAULT_STATE(); }
  if (!Array.isArray(S.juzDone)) S.juzDone = [];
}
function save() { localStorage.setItem('khatma.v1', JSON.stringify(S)); }

function logPage(p) {
  const k = dayKey();
  const set = new Set(S.read[k] || []);
  if (set.has(p)) return false;
  set.add(p); S.read[k] = [...set].sort((a, b) => a - b);
  save(); return true;
}
function logJuz(j) {
  const done = new Set(S.juzDone);
  done.add(j); S.juzDone = [...done].sort((a, b) => a - b);
  const pages = pagesOfJuz(j);
  pages.forEach(p => { const k = dayKey(); const s = new Set(S.read[k] || []); s.add(p); S.read[k] = [...s].sort((a, b) => a - b); });
  save();
}
function pagesOfJuz(j) { return Q.pages.filter(p => p.juz.includes(j)).map(p => p.p); }
function pagesToday() { return (S.read[dayKey()] || []).length; }
function streak() {
  let n = 0, k = dayKey();
  if (!(S.read[k] || []).length) k = addDays(k, -1);
  while ((S.read[k] || []).length) { n++; k = addDays(k, -1); }
  return n;
}
function totalPages() { return Object.values(S.read).reduce((a, b) => a + b.length, 0); }

/* ---------- quran data ---------- */
let Q = null;
async function loadQuran() {
  if (Q) return Q;
  const r = await fetch('data/quran.json');
  Q = await r.json();
  Q.byPage = {}; Q.pages.forEach(p => { Q.byPage[p.p] = p; });
  Q.chapters.forEach(c => { Q.byPage[c.pages[0]] = Q.byPage[c.pages[0]]; });
  return Q;
}
const surahName = id => (Q.chapters.find(c => c.id === +id) || { name: '' }).name;

/* ---------- toast ---------- */
let toastT;
function toast(msg) {
  let t = $('.toast');
  if (!t) { t = el('div', 'toast'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800);
}

/* ---------- router ---------- */
let currentTab = 'home';

function nav() {
  const routes = { home: viewHome, read: viewReader, khatma: viewKhatmaList, stats: viewStats, settings: viewSettings };
  const hash = location.hash.replace(/^#\/?/, '') || 'home';
  const [name, arg] = hash.split('/');
  const fn = routes[name] || viewHome;
  currentTab = name;
  $$('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === name || (name === 'khatma' && a.dataset.tab === 'khatma')));
  document.body.classList.toggle('reading', name === 'read');
  if (/[?&]night=1/.test(location.search)) S.night = true;   // test hook, also used by the screenshot pass
  document.body.classList.toggle('night', !!S.night);        // night choice survives a reload
  const view = $('#view');
  view.innerHTML = '';
  view.classList.toggle('nopad', name === 'read');
  view.scrollTop = 0;
  fn(view, arg);
}
window.addEventListener('hashchange', nav);
window.addEventListener('DOMContentLoaded', async () => {
  load();
  await loadQuran();
  nav();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
});

/* ---------- shared bits ---------- */
function topBar(title, sub, left) {
  const t = el('div', 'top');
  t.innerHTML = `<div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
  if (left) t.appendChild(left);
  return t;
}
function ring(pct, big, small) {
  const r = el('div', 'ring');
  r.style.background = `conic-gradient(#C6A15B 0 ${pct}%, rgba(255,255,255,.13) 0)`;
  r.innerHTML = `<div><div><div style="font-size:19px;font-weight:800;color:#FBF6EA;direction:rtl;unicode-bidi:isolate">${big}</div>
    <div style="font-size:10px;color:#BFD3CB;margin-top:2px">${small}</div></div></div>`;
  return r;
}
function avatar(name, i) {
  const colors = ['#E9DFC6', '#DDE8E1', '#F0E2C8', '#DCE6DF', '#EFE3D6'];
  return `<div class="av" style="background:${colors[i % colors.length]}">${(name || '؟').trim()[0]}</div>`;
}

/* ---------- home ---------- */
function viewHome(root) {
  const today = pagesToday(), goal = S.goalPages, pct = clamp(Math.round(today / goal * 100), 0, 100);
  const st = streak();
  const days = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
  const tk = dayKey();
  const todayIdx = (new Date().getDay() + 1) % 7; // Sunday=0 -> sat index 6

  const wrap = el('div', 'pad');
  wrap.innerHTML = `
    <div class="row sp" style="padding:12px 0 4px">
      <div>
        <div style="font-size:19px;font-weight:800">السلام عليكم، ${S.name}</div>
        <div class="small muted" style="margin-top:3px">${fmtDay.format(new Date())}</div>
      </div>
      <div class="av" style="width:38px;height:38px;font-size:14px">${S.name[0]}</div>
    </div>`;

  const hero = el('div', 'hero');
  hero.style.marginTop = '10px';
  hero.innerHTML = `<div class="arc"></div><div class="arc2"></div>
    <div class="row sp" style="position:relative">
      <div>
        <div style="font-size:11px;color:#C6A15B;font-weight:800">ورد اليوم</div>
        <div style="font-size:21px;font-weight:800;margin-top:6px">${ar(today)} من ${ar(goal)} صفحة</div>
        <div style="font-size:11.5px;color:#BFD3CB;margin-top:6px">آخر موضع: صفحة ${ar(S.lastPage)}</div>
      </div>
    </div>
    <div class="row sp" style="margin-top:14px;position:relative">
      <div class="row g6">
        <div class="pill" style="background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.12);color:#F3E7C8">${ar(Math.max(0, goal - today))} صفحة متبقية</div>
      </div>
      <button class="btn gold" id="goRead" style="padding:10px 18px">أكمل ←</button>
    </div>`;
  hero.querySelector('.row.sp').appendChild(ring(pct, ar(pct) + '٪', 'اليوم'));
  wrap.appendChild(hero);
  hero.querySelector('#goRead').onclick = () => { location.hash = '#/read'; };

  const streakCard = el('div', 'card');
  streakCard.style.cssText = 'padding:12px 14px 10px;margin-top:12px';
  streakCard.innerHTML = `<div class="row sp" style="margin-bottom:10px">
      <div class="semi mid">سلسلة القراءة</div>
      <div class="small" style="color:#B07C2E;font-weight:800">${st ? ar(st) + ' يوم متتالي' : 'ابدأ اليوم'}</div>
    </div><div class="days"></div>`;
  const daysBox = streakCard.querySelector('.days');
  days.forEach((d, i) => {
    const k = addDays(tk, -(6 - i));
    const on = (S.read[k] || []).length > 0;
    const c = el('div');
    c.innerHTML = `<div class="tiny muted" style="margin-bottom:5px">${d}</div><div class="d ${on ? 'on' : ''}">${on ? '✓' : ''}</div>`;
    daysBox.appendChild(c);
  });
  wrap.appendChild(streakCard);

  // wird from a group khatma: the juz I reserved and have not finished
  const mineK = S.khatmas.map(k => [k, Object.entries(k.juz).find(([, v]) => v.by === 'me' && v.status === 'taken')]).find(x => x[1]);
  if (mineK) {
    const [k, jj] = mineK; const jn = jj[0];
    const pages = pagesOfJuz(+jn);
    const wc = el('div', 'card');
    wc.style.cssText = 'padding:12px 14px;margin-top:12px;border:1px solid rgba(198,161,91,.45);background:#FFFCF5';
    wc.innerHTML = `<div class="row sp"><div class="semi mid">وردك في ${k.name}</div><div class="chip" style="background:#F3EBD9;border-color:#DCC79A;color:#8A6A2A">الجزء ${ar(jn)}</div></div>
      <div class="small muted" style="margin:8px 0 2px">من صفحة ${ar(pages[0])} إلى صفحة ${ar(pages[pages.length - 1])}</div>
      <div class="small muted" style="margin:0 0 10px">${pageN(pages.length)}</div>
      <button class="btn primary" id="goWird" style="width:100%">اقرأ وردك</button>`;
    wc.querySelector('#goWird').onclick = () => { location.hash = '#/read/' + pages[0]; };
    wrap.appendChild(wc);
  }

  const h = el('div', 'row sp');
  h.style.cssText = 'margin:14px 0 8px';
  h.innerHTML = `<div style="font-size:15px;font-weight:800">ختماتي</div><a href="#/khatma" class="small muted" style="text-decoration:none">عرض الكل</a>`;
  wrap.appendChild(h);

  if (!S.khatmas.length) {
    const c = el('div', 'card');
    c.style.cssText = 'padding:18px;text-align:center';
    c.innerHTML = `<div style="font-size:13px;font-weight:800;margin-bottom:6px">لا توجد ختمة بعد</div>
      <div class="small muted" style="margin-bottom:12px">أنشئ ختمة واقسم الأجزاء على أهلك وأصدقائك</div>
      <button class="btn primary" id="newK">إنشاء ختمة</button>`;
    c.querySelector('#newK').onclick = () => { location.hash = '#/khatma/new'; };
    wrap.appendChild(c);
  } else {
    S.khatmas.slice(0, 3).forEach(k => wrap.appendChild(khatmaCard(k)));
  }
  wrap.style.paddingBottom = '20px';
  root.appendChild(wrap);
}

function khatmaCard(k) {
  const done = Object.values(k.juz).filter(j => j.status === 'done').length;
  const pct = Math.round(done / 30 * 100);
  const c = el('div', 'card');
  c.style.cssText = 'padding:12px 14px;margin-bottom:10px;cursor:pointer';
  const mine = Object.entries(k.juz).find(([, v]) => v.by === 'me' && v.status === 'taken');
  c.innerHTML = `<div class="row sp"><div class="semi">${k.name}</div><div style="font-size:13px;font-weight:800;color:#0F6B57">${ar(pct)}٪</div></div>
    <div class="bar" style="margin:10px 0 9px"><i style="width:${pct}%"></i></div>
    <div class="row sp" style="align-items:center"><div class="small muted">${ar(done)} من ٣٠ جزءاً</div>
    <div class="row g6">${k.members.slice(0, 3).map((m, i) => avatar(m.name, i)).join('')}${k.members.length > 3 ? `<div class="av" style="background:rgba(12,59,49,.08)">+${ar(k.members.length - 3)}</div>` : ''}</div></div>
    <div class="small muted" style="margin-top:4px">${ar(k.members.length)} أعضاء</div>
    ${mine ? `<div class="small" style="color:#B07C2E;font-weight:700;margin-top:6px">دورك: الجزء ${ar(mine[0])}</div>` : ''}`;
  c.onclick = () => { location.hash = '#/khatma/' + k.id; };
  return c;
}

/* ---------- stats ---------- */
function viewStats(root) {
  const wrap = el('div', 'pad');
  const last7 = [...Array(7)].map((_, i) => addDays(dayKey(), -(6 - i)));
  const vals = last7.map(k => (S.read[k] || []).length);
  const max = Math.max(1, ...vals);
  const bars = last7.map((k, i) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px">
      <div style="width:100%;height:64px;display:flex;align-items:flex-end">
        <div style="width:100%;height:${Math.max(6, Math.round(vals[i] / max * 64))}px;border-radius:7px;background:${vals[i] ? 'linear-gradient(180deg,#C6A15B,#B08C46)' : '#EDE4D1'}"></div>
      </div>
      <div class="tiny muted">${['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'][(new Date(k).getDay() + 1) % 7]}</div></div>`).join('');

  wrap.innerHTML = `<div class="top"><div><h1>إحصائياتي</h1><div class="sub">آخر ٧ أيام</div></div></div>
    <div class="row g8" style="margin:8px 0 12px">
      <div class="card" style="flex:1;padding:10px"><div class="tiny muted">صفحات</div><div style="font-size:19px;font-weight:800;margin-top:2px">${ar(totalPages())}</div></div>
      <div class="card" style="flex:1;padding:10px"><div class="tiny muted">أجزاء</div><div style="font-size:19px;font-weight:800;margin-top:2px;color:#0F6B57">${ar(S.juzDone.length)}</div></div>
      <div class="card" style="flex:1;padding:10px"><div class="tiny muted">السلسلة</div><div style="font-size:19px;font-weight:800;margin-top:2px;color:#B07C2E">${ar(streak())}</div></div>
    </div>
    <div class="card" style="padding:12px 14px"><div class="row sp" style="margin-bottom:8px"><div class="semi mid">هذا الأسبوع</div><div class="tiny muted">${ar(vals.reduce((a, b) => a + b, 0))} صفحة</div></div>
      <div class="row g6">${bars}</div></div>
    <div class="card" style="padding:12px 14px;margin-top:12px">
      <div class="semi mid" style="margin-bottom:8px">الأجزاء المكتملة</div>
      <div class="grid30">${[...Array(30)].map((_, i) => `<div class="jz ${S.juzDone.includes(i + 1) ? 'done' : ''}" style="cursor:default">${ar(i + 1)}</div>`).join('')}</div>
    </div>`;
  wrap.style.paddingBottom = '20px';
  root.appendChild(wrap);
}

/* ---------- settings ---------- */
function viewSettings(root) {
  const wrap = el('div', 'pad');
  wrap.innerHTML = `<div class="top"><div><h1>حسابي</h1><div class="sub">الإعدادات</div></div></div>
    <div class="card" style="padding:14px;margin-top:8px">
      <label>الاسم</label><input id="fName" value="${S.name}">
      <label>وردك اليومي (صفحات) — الجزء = ٢٠ صفحة</label>
      <input id="fGoal" type="number" min="1" max="60" value="${S.goalPages}">
      <label>الوضع الليلي للمصحف</label>
      <div class="row sp" style="padding:4px 0">
        <div class="small muted">خلفية داكنة مريحة للقراءة ليلاً</div>
        <button class="btn ghost" id="fNight" style="padding:8px 14px">${S.night ? 'مفعّل' : 'مغلق'}</button>
      </div>
      <button class="btn primary" id="fSave" style="margin-top:14px">حفظ</button>
    </div>
    <div class="card" style="padding:14px;margin-top:12px">
      <div class="semi mid" style="margin-bottom:6px">المصحف على جهازك</div>
      <div class="small muted" id="offLine" style="line-height:1.9">جارٍ الفحص…</div>
      <div id="offBar" style="height:6px;border-radius:3px;background:rgba(0,0,0,.08);margin:10px 0 0;display:none;overflow:hidden"><div id="offFill" style="height:100%;width:0;background:var(--deep)"></div></div>
      <button class="btn primary" id="offBtn" style="margin-top:12px;display:none">تحميل المصحف كاملاً</button>
    </div>
    <div class="card" style="padding:14px;margin-top:12px">
      <div class="semi mid" style="margin-bottom:6px">عن التطبيق</div>
      <div class="small muted" style="line-height:1.9">صفحات مصحف المدينة المنوّرة المطبوع، ٦٠٤ صفحة، مع إزالة إطار الصفحة الزخرفي فقط.<br>
      الصفحات من مصحف المدينة المطبوع — مجمع الملك فهد لطباعة المصحف الشريف.</div>
    </div>`;
  root.appendChild(wrap);
  const offLine = $('#offLine'), offBtn = $('#offBtn'), offBar = $('#offBar'), offFill = $('#offFill');
  const pageUrl = n => new URL('pages/' + String(n).padStart(3, '0') + '.png', location.href).href;
  function showOff(have, total) {
    offLine.textContent = have >= total
      ? 'المصحف كامل على جهازك — ٦٠٤ صفحة، نحو ١٥٤ م.ب، ويعمل دون إنترنت.'
      : 'الصفحات المحفوظة: ' + ar(have) + ' من ' + ar(total) + '. التحميل الكامل نحو ١٥٤ م.ب.';
    offBtn.style.display = have >= total ? 'none' : '';
    offBtn.textContent = have ? 'إكمال تحميل المصحف' : 'تحميل المصحف كاملاً (١٥٤ م.ب)';
  }
  showOff(0, 604);   // never leave the placeholder on screen
  async function countOffline() {
    if (!('caches' in window)) { offLine.textContent = 'المتصفح لا يدعم الحفظ دون اتصال.'; return 0; }
    const c = await caches.open('khatma-pages');
    const keys = await c.keys();
    let have = 0;
    for (const r of keys) if (/\/pages\/\d{3}\.png$/.test(new URL(r.url).pathname)) have++;
    showOff(have, 604); return have;
  }
  offBtn.onclick = async () => {
    offBtn.disabled = true; offBar.style.display = 'block';
    const c = await caches.open('khatma-pages');
    const todo = [];
    for (let n = 1; n <= 604; n++) { const u = pageUrl(n); if (!(await c.match(u))) todo.push(u); }
    let done = 604 - todo.length;
    const paint = () => { offFill.style.width = Math.round(done / 604 * 100) + '%'; showOff(done, 604); };
    paint();
    const worker = async () => {
      while (todo.length) {
        const u = todo.shift();
        try { const r = await fetch(u); if (r.ok) await c.put(u, r); } catch (e) { }
        done++; paint();
      }
    };
    await Promise.all([0, 1, 2, 3].map(worker));
    offBtn.disabled = false;
    toast(done >= 604 ? 'تم تحميل المصحف كاملاً' : 'توقف التحميل — أكمل لاحقاً');
  };
  countOffline().catch(() => { offLine.textContent = 'تعذّر فحص الصفحات المحفوظة.'; });
  if (location.search.indexOf('dl=1') > -1) setTimeout(() => offBtn.click(), 400);   // test hook
  $('#fNight').onclick = () => { S.night = !S.night; save(); document.body.classList.toggle('night', S.night); nav(); };
  $('#fSave').onclick = () => {
    S.name = ($('#fName').value || 'حازم').trim();
    S.goalPages = clamp(+$('#fGoal').value || 20, 1, 60);
    save(); toast('تم الحفظ'); nav();
  };
}
