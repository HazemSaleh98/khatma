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
  wirds: [],           // completed wirds: [{day, first, last}]
  khatmaDone: false,   // the 604 pages are finished
  juzDone: [],         // completed juz numbers
  khatmas: [],
  createdAt: dayKey(),
});

let S = null;
function load() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem('khatma.v1') || '{}') || {}; } catch (e) { raw = {}; }
  S = Object.assign(DEFAULT_STATE(), raw);
  if (!Array.isArray(S.juzDone)) S.juzDone = [];
  if (!Array.isArray(raw.wirds)) {
    // install from before the wird ledger: every goal-sized block behind the
    // current page counts as a wird already read
    const goal = clamp(S.goalPages || 20, 1, 60), total = Math.ceil(604 / goal);
    const n = clamp(Math.floor((clamp(S.lastPage || 1, 1, 604) - 1) / goal), 0, total);
    S.wirds = Array.from({ length: n }, (_, i) => ({ day: null, first: i * goal + 1, last: Math.min((i + 1) * goal, 604) }));
  }
  if (typeof S.khatmaDone !== 'boolean') S.khatmaDone = false;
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
let homeDay = null;

function nav() {
  if (PT_TIMER) { clearInterval(PT_TIMER); PT_TIMER = null; }
  const routes = { home: viewHome, read: viewReader, khatma: viewKhatmaList, stats: viewStats, settings: viewSettings, more: viewMore, index: viewIndex, adhkar: viewAdhkar, prayer: viewPrayer };
  const hash = location.hash.replace(/^#\/?/, '') || 'home';
  const [name, arg] = hash.split('/');
  let fn = routes[name] || viewHome;
  if (name === 'adhkar' && arg) fn = viewAdhkarCat;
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
// a new day starts a new wird: re-render home if the app stayed open past midnight
setInterval(() => { if (currentTab === 'home' && homeDay && homeDay !== dayKey()) nav(); }, 30000);
window.addEventListener('DOMContentLoaded', async () => {
  load();
  await loadQuran();
  await loadWirds();
  await loadAdhkar();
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
const JUZ_WORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
  'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون',
  'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون', 'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون'];

let WIRDS = null;
async function loadWirds() {
  if (WIRDS) return WIRDS;
  try { WIRDS = await (await fetch('data/wird.json')).json(); } catch (e) { WIRDS = {}; }
  return WIRDS;
}
function wirdRange() {
  const goal = clamp(S.goalPages || 20, 1, 60);
  const first = clamp(S.lastPage || 1, 1, 604);
  const last = clamp(first + goal - 1, 1, 604);
  return { first, last, goal };
}
function firstAyahText(p) {
  const pg = Q.byPage[p];
  if (!pg || !pg.l || !pg.l.length) return '';
  const words = pg.l[0].map(w => w[0]);
  while (words.length && /^[٠-٩]+$/.test(words[words.length - 1])) words.pop();
  return words.join(' ');
}
const wirdTotal = () => Math.ceil(604 / clamp(S.goalPages || 20, 1, 60));
const wirdsDone = () => (S.wirds || []).length;
const doneToday = () => (S.wirds || []).some(w => w.day === dayKey());
function wirdStats() {
  const total = wirdTotal();
  if (S.khatmaDone) return { total, prev: total, next: 0, today: true, complete: true };
  const prev = clamp(wirdsDone(), 0, total);
  return { total, prev, next: Math.max(0, total - prev - 1), today: doneToday(), complete: false };
}

function viewHome(root) {
  const { first, last } = wirdRange();
  const w = WIRDS || {};
  const a = w[first] || { f: [1, 1] }, b = w[last] || { f: [114, 6] };
  const juz = (Q.byPage[first] || { juz: [1] }).juz[0] || 1;
  const st = wirdStats();
  const pct = st.complete ? 100 : clamp(Math.round(st.prev / st.total * 100), 0, 100);
  const wrap = el('div', 'home');
  wrap.innerHTML = `
    <div class="hbar">
      <div class="hb-acts">
        <button class="hbtn" id="hBook" aria-label="إشارة مرجعية"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg></button>
        <button class="hbtn" id="hHeart" aria-label="المفضلة"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20z"/></svg></button>
        <button class="hbtn" id="hShare" aria-label="مشاركة"><svg viewBox="0 0 24 24"><path d="M12 16V4M8 8l4-4 4 4M5 14v5h14v-5"/></svg></button>
      </div>
      <div class="hb-title">الورد الحالي</div>
    </div>
    <div class="hbody">
      <div class="wcard">
        <div class="wc-top"><span class="wc-lab">من قوله تعالى</span><span class="wc-juz">الجزء ${JUZ_WORD[juz] || ar(juz)}</span></div>
        <div class="wc-ayah">«${firstAyahText(first)}»</div>
        <div class="wc-rows">
          <div class="wrow"><span class="wref">سورة ${surahName(a.f[0])} - آية ${ar(a.f[1])}</span><span class="wpg">صفحة ${ar(first)}</span></div>
          <div class="wrule"></div>
          <div class="wrow"><span class="wref">إلى سورة ${surahName(b.l[0])} - آية ${ar(b.l[1])}</span><span class="wpg">صفحة ${ar(last)}</span></div>
        </div>
      </div>
      <div class="wbtns">
        ${st.complete || st.today
        ? `<button class="wbtn gold done" id="hDone" disabled><svg class="tick" viewBox="0 0 24 24"><path d="M4.5 12.5l5 5 10-11"/></svg>${st.complete ? 'أتممت الختمة' : 'أتممت ورد اليوم'}</button>`
        : `<button class="wbtn gold" id="hDone">أتممت القراءة</button>`}
        ${st.complete
        ? `<button class="wbtn green" id="hNew">ابدأ ختمة جديدة</button>`
        : `<button class="wbtn green" id="hGo">تابع قراءة الورد</button>`}
      </div>
      <div class="kprog">
        <div class="kp-t">الختمة الحالية</div>
        <div class="kp-bar"><i style="width:${pct}%"></i></div>
        <div class="kp-n"><span>الأوراد السابقة: ${ar(st.prev)}</span><span>الأوراد القادمة: ${ar(st.next)}</span></div>
      </div>
    </div>`;
  root.appendChild(wrap);
  homeDay = dayKey();
  if (st.complete) {
    $('#hNew').onclick = () => {
      S.lastPage = 1; S.wirds = []; S.khatmaDone = false; save();
      toast('ختمة جديدة — تقبّل الله'); nav();
    };
  } else {
    $('#hGo').onclick = () => { location.hash = '#/read/' + first; };
    $('#hDone').onclick = () => {
      // one wird per day: a second press the same day must not advance the khatma
      if (doneToday()) { toast('ورد اليوم مكتمل'); return; }
      S.wirds = [...S.wirds, { day: dayKey(), first, last }];
      for (let p = first; p <= last; p++) logPage(p);
      if (last >= 604) { S.khatmaDone = true; S.lastPage = 604; toast('أتممت الختمة — تقبّل الله'); }
      else { S.lastPage = clamp(last + 1, 1, 604); toast('تم ورد اليوم — تقبّل الله'); }
      save(); nav();
    };
  }
  $('#hBook').onclick = () => {
    S.bookmark = S.bookmark === first ? null : first; save();
    toast(S.bookmark ? 'إشارة على صفحة ' + ar(first) : 'أُزيلت الإشارة');
  };
  $('#hHeart').onclick = () => {
    S.fav = !S.fav; save();
    $('#hHeart').classList.toggle('on', !!S.fav);
    toast(S.fav ? 'أُضيف الورد إلى المفضلة' : 'أُزيل من المفضلة');
  };
  $('#hShare').onclick = async () => {
    const text = 'ورد اليوم: من صفحة ' + ar(first) + ' إلى صفحة ' + ar(last) + ' — تطبيق ختمة';
    try {
      if (navigator.share) await navigator.share({ title: 'ختمة', text, url: location.href });
      else { await navigator.clipboard.writeText(text + ' ' + location.href); toast('نُسخ الورد'); }
    } catch (e) {}
  };
  if (S.fav) $('#hHeart').classList.add('on');
}


/* ---------- index (surahs + juz) ---------- */
function viewIndex(root) {
  const juzStart = j => { const pg = Q.pages.find(p => p.juz.includes(j)); return pg ? pg.p : 1; };
  const wrap = el('div', 'home');
  wrap.innerHTML = `
    <div class="hbar hb-rel">
      <div class="hb-title">الفهرس</div>
      <button class="hbtn hb-left" id="ixSearch" aria-label="بحث"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg></button>
    </div>
    <div class="ix-body">
      <div class="seg"><button class="seg-b on" data-t="surahs">السور</button><button class="seg-b" data-t="juz">الأجزاء</button></div>
      <div class="ix-search" id="ixBox"><input id="ixQ" type="search" placeholder="ابحث بالاسم"></div>
      <div class="ix-list" id="ixList"></div>
    </div>`;
  root.appendChild(wrap);
  let tab = 'surahs', q = '';
  const list = $('#ixList', wrap), box = $('#ixBox', wrap), input = $('#ixQ', wrap);
  function rows() {
    if (tab === 'surahs') {
      return Q.chapters
        .filter(c => !q || c.name.includes(q))
        .map(c => ({ label: ar(c.id) + '. سورة ' + c.name, page: c.pages[0] }));
    }
    return [...Array(30)].map((_, i) => i + 1)
      .filter(j => !q || ('الجزء ' + JUZ_WORD[j]).includes(q) || String(j).includes(q))
      .map(j => ({ label: ar(j) + '. الجزء ' + JUZ_WORD[j], page: juzStart(j) }));
  }
  function paint() {
    const r = rows();
    list.innerHTML = r.length
      ? r.map(x => `<a class="irow" href="#/read/${x.page}"><span class="iname">${x.label}</span><span class="ileft"><span class="ipage">صفحة ${ar(x.page)}</span><span class="ichev">›</span></span></a>`).join('')
      : '<div class="empty">لا نتائج</div>';
  }
  wrap.querySelectorAll('.seg-b').forEach(b => b.onclick = () => {
    tab = b.dataset.t; wrap.querySelectorAll('.seg-b').forEach(x => x.classList.toggle('on', x === b)); paint();
  });
  $('#ixSearch', wrap).onclick = () => { box.classList.toggle('on'); if (box.classList.contains('on')) input.focus(); else { input.value = ''; q = ''; paint(); } };
  input.oninput = () => { q = input.value.trim(); paint(); };
  paint();
}

function viewMore(root) {
  const { first } = wirdRange();
  const st = wirdStats();
  const I = {
    refresh: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v4h-4"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    list: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M4 5h7a3 3 0 0 1 3 3v11a2 2 0 0 0-2-2H4z"/><path d="M20 5h-4a3 3 0 0 0-3 3v11a2 2 0 0 1 2-2h5z"/></svg>',
    bookmark: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="3"/><circle cx="17" cy="10" r="2.2"/><path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><path d="M4 7h9M18 7h2M4 17h4M13 17h7"/><circle cx="15.5" cy="7" r="2.2"/><circle cx="10.5" cy="17" r="2.2"/></svg>',
    bars: '<svg viewBox="0 0 24 24"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  };
  const row = r => `<a class="mrow2" href="${r.href}">
      <span class="mico">${r.icon}</span><span class="mlab">${r.label}</span>
      ${r.badge != null ? `<span class="mbadge">${ar(r.badge)}</span>` : ''}
      ${r.circ ? '<span class="mcirc">›</span>' : ''}
      <span class="mchev2">‹</span></a>`;
  const sec = (t, rows) => `<div class="msec">${t}</div><div class="mlist">${rows.map(row).join('')}</div>`;
  const wrap = el('div', 'home');
  wrap.innerHTML = `
    <div class="hbar"><div class="hb-title">المزيد</div></div>
    <div class="mbody">
      ${sec('الختمة الحالية', [
        { label: 'الأوراد السابقة', badge: st.prev, circ: true, href: '#/stats', icon: I.refresh },
        { label: 'الأوراد القادمة', badge: st.next, circ: true, href: '#/read/' + first, icon: I.refresh },
        { label: 'بدء ختمة جديدة', href: '#/khatma/new', icon: I.plus },
      ])}
      ${sec('المصحف', [
        { label: 'الفهرس', href: '#/index', icon: I.list },
        { label: 'المصحف كامل', href: '#/read', icon: I.book },
        { label: 'الإشارة المرجعية', href: '#/read/' + (S.bookmark || S.lastPage), icon: I.bookmark },
        { label: 'ختماتي', href: '#/khatma', icon: I.users },
      ])}
      ${sec('مواقيت الصلاة', [
        { label: 'مواقيت اليوم', href: '#/prayer', icon: I.clock },
        { label: 'طريقة الحساب', href: '#/prayer', icon: I.gear },
      ])}
      ${sec('الإعدادات', [
        { label: 'الاسم والهدف اليومي', href: '#/settings', icon: I.gear },
        { label: 'الإحصائيات', href: '#/stats', icon: I.bars },
      ])}
    </div>`;
  root.appendChild(wrap);
}


/* ---------- adhkar ---------- */
let ADH = null, PT_TIMER = null;
async function loadAdhkar() {
  if (ADH) return ADH;
  try { ADH = await (await fetch('data/adhkar.json')).json(); } catch (e) { ADH = { categories: [], source: '' }; }
  return ADH;
}
const ADH_STYLE = {
  morning: ['#1E88E5', '#0D47A1', '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.2 5.2l1.9 1.9M16.9 16.9l1.9 1.9M18.8 5.2l-1.9 1.9M7.1 16.9l-1.9 1.9"/>'],
  evening: ['#5E35B1', '#311B92', '<path d="M17.5 14.5A7.5 7.5 0 0 1 9 4.2a7.8 7.8 0 1 0 8.5 10.3z"/><path d="M17 4.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"/>'],
  sleep: ['#8E24AA', '#4A148C', '<path d="M17.5 14.5A7.5 7.5 0 0 1 9 4.2a7.8 7.8 0 1 0 8.5 10.3z"/>'],
  after_prayer: ['#43A047', '#1B5E20', '<circle cx="12" cy="6.5" r="2.6"/><path d="M8 20v-4.2a4 4 0 0 1 8 0V20z"/>'],
  waking: ['#26A69A', '#00695C', '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 5v3M6 8l1.6 1.6M18 8l-1.6 1.6"/>'],
  mosque: ['#EF6C00', '#BF360C', '<path d="M4 20V11a4 4 0 0 1 8 0v9M12 20V11a4 4 0 0 1 8 0v9M3 20h18M8 20v-5h4v5"/>'],
  sunnah_duas: ['#7CB342', '#33691E', '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8-4.3-4.1 5.9-.9z"/>'],
  quran_duas: ['#F9A825', '#E65100', '<path d="M4 5h7a3 3 0 0 1 3 3v11a2 2 0 0 0-2-2H4zM20 5h-4a3 3 0 0 0-3 3v11a2 2 0 0 1 2-2h5z"/>'],
};
function viewAdhkar(root) {
  const cats = (ADH && ADH.categories) || [];
  const wrap = el('div', 'home');
  wrap.innerHTML = `<div class="hbar"><div class="hb-title">الأذكار</div></div>
    <div class="adgrid">${cats.map(c => {
      const st = ADH_STYLE[c.key] || ['#43A047', '#1B5E20', ''];
      return `<a class="adcard" href="#/adhkar/${c.key}" style="background:linear-gradient(160deg,${st[0]},${st[1]})">
        <span class="adico"><svg viewBox="0 0 24 24">${st[2]}</svg></span>
        <span class="adttl">${c.title}</span></a>`;
    }).join('')}</div>
    <div class="adsrc">المصدر: ${ar((ADH && ADH.source) || '')}</div>`;
  root.appendChild(wrap);
}

const ADH_TASH = /[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g;
function adhBasmala(s) {
  return /^بسم الله الرحمن الرحيم$/.test(String(s).replace(ADH_TASH, '').replace(/\s+/g, ' ').trim());
}
function adhCount(c) {
  const n = Number(c) || 1;
  if (n <= 1) return 'مرة واحدة';
  if (n === 2) return 'مرتان';
  return ar(n) + (n <= 10 ? ' مرات' : ' مرة');
}
function adhLines(t) {
  // One block per source line: every part of a multi-surah item starts its own
  // block, so each surah opens with its own basmala on a line of its own.
  return String(t).split('\n').map(s => s.trim()).filter(Boolean);
}
function viewAdhkarCat(root, key) {
  const c = ((ADH && ADH.categories) || []).find(x => x.key === key);
  const wrap = el('div', 'home');
  if (!c) { wrap.innerHTML = '<div class="hbar"><div class="hb-title">الأذكار</div></div><div class="empty">القسم غير موجود</div>'; root.appendChild(wrap); return; }
  wrap.innerHTML = `<div class="hbar"><div class="hb-title">${c.title}</div>
      <div class="hb-acts"><a class="hbtn" href="#/adhkar" aria-label="رجوع"><svg viewBox="0 0 24 24"><path d="M14 6l-6 6 6 6"/></svg></a></div></div>
    <div class="adlist">
      ${c.items.map((it, i) => `<div class="aditem">
        ${it.ti ? `<div class="adti">${ar(it.ti)}</div>` : ''}
        <div class="adtext">${adhLines(it.t).map(p => `<div class="adp${adhBasmala(p) ? ' adbasm' : ''}">${ar(p)}</div>`).join('')}</div>
        <div class="adfoot">
          <span class="adcount">${adhCount(it.c)}</span>
          <span class="adtiny">${ar(i + 1)} من ${ar(c.items.length)}</span>
        </div>
        ${it.r ? `<div class="adref" data-full="${ar(it.r)}">${ar(it.r)}</div>` : ''}
      </div>`).join('')}
      <div class="adsrc">المصدر: ${ar(c.src)}</div>
    </div>`;
  root.appendChild(wrap);
  wrap.querySelectorAll('.adref').forEach(r => r.onclick = () => r.classList.toggle('open'));
}

/* ---------- prayer times ---------- */
const PT_METHODS = {
  egypt: { name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5 },
  mwl: { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
  umm: { name: 'أم القرى', fajr: 18.5, isha: 90 },
};
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const psin = d => Math.sin(d * D2R), pcos = d => Math.cos(d * D2R), ptan = d => Math.tan(d * D2R);
const pasin = x => Math.asin(x) * R2D, pacos = x => Math.acos(x) * R2D;
const patan2 = (y, x) => Math.atan2(y, x) * R2D, patan = x => Math.atan(x) * R2D;
const fixA = a => { a -= 360 * Math.floor(a / 360); return a < 0 ? a + 360 : a; };
const fixH = a => { a -= 24 * Math.floor(a / 24); return a < 0 ? a + 24 : a; };
function julian(y, m, d) { if (m <= 2) { y -= 1; m += 12; } const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5; }
function sunPos(jd) {
  const D = jd - 2451545.0;
  const g = fixA(357.529 + 0.98560028 * D), q = fixA(280.459 + 0.98564736 * D);
  const L = fixA(q + 1.915 * psin(g) + 0.020 * psin(2 * g)), e = 23.439 - 0.00000036 * D;
  const RA = fixH(patan2(pcos(e) * psin(L), pcos(L)) / 15);
  return { decl: pasin(psin(e) * psin(L)), eqt: q / 15 - RA };
}
function prayerTimes(date, lat, lng, mk) {
  const M = PT_METHODS[mk] || PT_METHODS.egypt;
  const tz = -date.getTimezoneOffset() / 60;
  const sp = sunPos(julian(date.getFullYear(), date.getMonth() + 1, date.getDate()));
  const decl = sp.decl, eqt = sp.eqt;
  const dhuhr = fixH(12 - lng / 15 - eqt + tz);
  const T = ang => { const c = (-psin(ang) - psin(decl) * psin(lat)) / (pcos(decl) * pcos(lat)); return Math.abs(c) > 1 ? NaN : pacos(c) / 15; };
  const asrAng = patan(1 / (1 + ptan(Math.abs(lat - decl))));
  return {
    fajr: dhuhr - T(M.fajr), sunrise: dhuhr - T(0.833), dhuhr,
    asr: dhuhr + T(-asrAng), maghrib: dhuhr + T(0.833),
    isha: M.isha > 24 ? dhuhr + T(0.833) + M.isha / 60 : dhuhr + T(M.isha),
  };
}
const ptClock = h => { const m = Math.ceil(fixH(h) * 60 - 1e-6); const hh = Math.floor(m / 60) % 24, mm = m % 60; return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };
const ptAr = s => ar(s.replace(':', '٫'));
function ptLoc() {
  return new Promise(res => {
    const fallback = { lat: 30.0131, lng: 31.2089, label: 'الجيزة (موقع افتراضي)', fallback: true };
    if (S.ptLoc && S.ptLoc.lat) return res(S.ptLoc);
    if (!navigator.geolocation) return res(fallback);
    const done = v => { S.ptLoc = v; save(); res(v); };
    const timer = setTimeout(() => done(fallback), 7000);
    navigator.geolocation.getCurrentPosition(
      p => { clearTimeout(timer); done({ lat: +p.coords.latitude.toFixed(4), lng: +p.coords.longitude.toFixed(4), label: 'موقعك الحالي', fallback: false }); },
      () => { clearTimeout(timer); done(fallback); },
      { timeout: 6000, maximumAge: 600000 });
  });
}
function viewPrayer(root) {
  const mk = S.ptMethod || 'egypt';
  const wrap = el('div', 'home');
  wrap.innerHTML = `<div class="hbar"><div class="hb-title">مواقيت الصلاة</div></div>
    <div class="ptbody">
      <div class="ptnext"><div class="ptnl">الصلاة القادمة</div><div class="ptnn" id="ptName">…</div><div class="ptnc" id="ptCount">…</div></div>
      <div class="ptlist" id="ptList"><div class="empty">جارٍ حساب المواقيت…</div></div>
      <div class="ptmeta" id="ptMeta"></div>
      <div class="ptmeth">${Object.entries(PT_METHODS).map(([k, v]) => `<button class="ptm ${k === mk ? 'on' : ''}" data-m="${k}">${v.name}</button>`).join('')}</div>
      <div class="ptnote">الحساب فلكي على الجهاز من خط العرض وخط الطول والطريقة المختارة، دون أي خدمة خارجية.</div>
    </div>`;
  root.appendChild(wrap);
  const NAMES = [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
  let loc = null;
  function paint() {
    if (!loc) return;
    const now = new Date();
    const t = prayerTimes(now, loc.lat, loc.lng, mk);
    const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    let next = null, nextName = '';
    for (const [k, n] of NAMES) { const v = t[k]; if (!isNaN(v) && fixH(v) * 60 > nowMin) { next = fixH(v) * 60; nextName = n; break; } }
    if (next == null) { const t2 = prayerTimes(new Date(now.getTime() + 864e5), loc.lat, loc.lng, mk); next = fixH(t2.fajr) * 60 + 1440; nextName = 'الفجر'; }
    const left = Math.max(0, next - nowMin);
    const hh = Math.floor(left / 60), mm = Math.floor(left % 60), ss = Math.floor((left * 60) % 60);
    $('#ptName').textContent = nextName;
    $('#ptCount').textContent = 'بعد ' + (hh ? ar(hh) + ' س ' : '') + ar(mm) + ' د ' + ar(ss) + ' ث';
    $('#ptList').innerHTML = NAMES.map(([k, n]) => `<div class="ptrow ${n === nextName ? 'on' : ''}"><span class="ptn">${n}</span><span class="ptt">${isNaN(t[k]) ? '—' : ptAr(ptClock(t[k]))}</span></div>`).join('');
    $('#ptMeta').textContent = (PT_METHODS[mk] || PT_METHODS.egypt).name + ' · ' + loc.label + ' · ' + ar(loc.lat.toFixed(3)) + '، ' + ar(loc.lng.toFixed(3));
  }
  ptLoc().then(l => { loc = l; paint(); if (PT_TIMER) clearInterval(PT_TIMER); PT_TIMER = setInterval(paint, 1000); });
  wrap.querySelectorAll('.ptm').forEach(b => b.onclick = () => {
    S.ptMethod = b.dataset.m; save();
    wrap.querySelectorAll('.ptm').forEach(x => x.classList.toggle('on', x === b));
    paint();
  });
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
