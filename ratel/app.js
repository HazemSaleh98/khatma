'use strict';
/* ============ core: utils, state, audio, storage, components, router ============ */

const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/[0-9]/g, d => AR[+d]);
const pad3 = n => String(n).padStart(3, '0');
const fmtT = s => { s = Math.max(0, Math.round(s || 0)); return ar(Math.floor(s / 60)) + ':' + ar(String(s % 60).padStart(2, '0')); };
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const PAGES = 604;

const IMG = p => `https://hazemsaleh98.github.io/khatma/pages/${pad3(p)}.png`;
const AUD = k => { const [s, a] = k.split(':').map(Number); return `https://everyayah.com/data/Minshawy_Murattal_128kbps/${pad3(s)}${pad3(a)}.mp3`; };
const verses = p => (window.QD.pages[p] ? window.QD.pages[p].v : []);
const juzOf = p => window.QD.juzOf(p);
const surahsOf = p => window.QD.surahOf(p);
const surahLabel = p => surahsOf(p).join(' · ');
/* fixed 15-line grid of the Madinah page (893x1680): top of line 1 and pitch */
const G_TOP = 196 / 1680, G_PITCH = 85 / 1680;
const lineTop = l => G_TOP + (l - 1) * G_PITCH;
const wordLabel = (page, key, w, n) => `الآية ${ar(+key.split(':')[1])} · الكلمة ${ar(w)} من ${ar(n)}`;

/* ============ state ============ */
const SKEY = 'ratel.v2';
function seedState() {
  const completed = []; for (let p = 1; p <= 581; p++) completed.push(p);
  const d = new Date(); const days = [];
  const kinds = ['full', 'full', 'part', 'full', 'miss', 'full', 'full'];
  const names = ['ج', 'خ', 'ر', 'ن', 'س', 'ح', 'أ'];
  for (let i = 6; i >= 0; i--) { const dt = new Date(d.getTime() - i * 864e5); days.push({ k: kinds[6 - i], l: names[6 - i] }); }
  return {
    v: 2,
    settings: { repeat: 3, pause: 7, autoPause: false, reminder: true },
    completed,
    todayPage: 582, todayDone: false, todayStep: 1,
    scores: { 1: 96, 80: 94, 2: 92 },
    words: [
      { page: 582, key: '78:10', w: 2, n: 3, img: 'assets/w-582-10-2.png' },
      { page: 582, key: '78:7', w: 2, n: 2, img: 'assets/w-582-7-2.png' },
      { page: 582, key: '78:19', w: 4, n: 4, img: 'assets/w-582-19-4.png' }
    ],
    streak: 12, longest: 12,
    review: [
      { page: 1, status: 'ok', score: 96, when: 'مراجعة ٣ يوم' },
      { page: 80, status: 'err', score: 88, when: 'مراجعة ١ يوم' },
      { page: 2, status: 'again', score: 74, when: 'مراجعة ٧ أيام' }
    ],
    stage: { d1: true, d3: true, d7: true, d30: false },
    missed: { days: 3, pages: [580, 583, 2] },
    days,
    started: null
  };
}
let S = load();
function load() {
  try { const raw = localStorage.getItem(SKEY); if (raw) { const o = JSON.parse(raw); if (o && o.v === 2) return o; } } catch (e) { }
  return seedState();
}
function save() { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { } }
function avgScore() { const v = Object.values(S.scores || {}); if (!v.length) return null; return Math.round(v.reduce((a, b) => a + b, 0) / v.length); }
function pageStatus(page) { const sc = S.scores[page]; if (sc == null) return 'none'; if (sc >= 93) return 'ok'; if (sc >= 80) return 'err'; return 'again'; }
function statusChip(st) {
  if (st === 'ok') return '<span class="chip green">مظبوطة</span>';
  if (st === 'err') return '<span class="chip orange">فيها غلط</span>';
  if (st === 'again') return '<span class="chip red">محتاجة إعادة</span>';

  return '<span class="chip grey">لسه ما اتفتحتش</span>';
}

/* ============ audio ============ */
const PB = {
  audio: new Audio(), keys: [], i: 0, rep: 0, repeat: 1, gapMs: 0, cbs: {}, timer: null, on: false,
  init() {
    this.audio.preload = 'auto';
    this.audio.addEventListener('ended', () => this._ended());
    this.audio.addEventListener('timeupdate', () => { if (this.cbs.onTime) this.cbs.onTime(this.audio.currentTime, this.audio.duration || 0); });
    this.audio.addEventListener('error', () => { if (this.cbs.onError) this.cbs.onError(); });
  },
  start(keys, opts) {
    this.stop(); this.keys = keys.slice(); this.i = (opts && opts.from) || 0; this.rep = 0;
    this.repeat = (opts && opts.repeat) || 1; this.gapMs = ((opts && opts.gap) || 0) * 1000;
    this.stopAtAyah = !!(opts && opts.stopAtAyah);
    this.cbs = opts || {}; this.on = true; this._play();
  },
  _play() {
    const k = this.keys[this.i]; if (!k) { this.on = false; if (this.cbs.onDone) this.cbs.onDone(); return; }
    this.audio.src = AUD(k);
    const pr = this.audio.play();
    if (pr && pr.catch) pr.catch(() => { if (this.cbs.onError) this.cbs.onError(); });
    if (this.cbs.onAyah) this.cbs.onAyah(k, this.i, this.rep);
  },
  _ended() {
    this.rep++;
    if (this.rep < this.repeat) {
      if (this.cbs.onRepeat) this.cbs.onRepeat(this.rep);
      if (this.gapMs) { if (this.cbs.onPause) this.cbs.onPause(this.gapMs / 1000); this.timer = setTimeout(() => this._play(), this.gapMs); }
      else this._play();
      return;
    }
    this.rep = 0;
    if (this.stopAtAyah) {
      this.on = false; this.audio.pause();
      if (this.cbs.onAyahEnd) this.cbs.onAyahEnd(this.keys[this.i], this.i);
      return;
    }
    this.i++;
    if (this.i < this.keys.length) {
      if (this.gapMs) { if (this.cbs.onPause) this.cbs.onPause(this.gapMs / 1000); this.timer = setTimeout(() => this._play(), this.gapMs); }
      else this._play();
    } else { this.on = false; if (this.cbs.onDone) this.cbs.onDone(); }
  },
  resumeNext() {
    if (this.i + 1 >= this.keys.length) { this.on = false; if (this.cbs.onDone) this.cbs.onDone(); return false; }
    this.i++; this.rep = 0; this.on = true; this._play(); return true;
  },
  currentKey() { return this.keys[this.i]; },
  restart() { clearTimeout(this.timer); this.rep = 0; this._play(); },
  toggle() {
    if (!this.on) { this.on = true; this.audio.play().catch(() => { }); return 'playing'; }
    if (this.audio.paused) { this.audio.play().catch(() => { }); return 'playing'; }
    this.audio.pause(); return 'paused';
  },
  stop() { clearTimeout(this.timer); this.on = false; this.cbs = {}; try { this.audio.pause(); this.audio.removeAttribute('src'); } catch (e) { } }
};
PB.init();

function playOne(key) { PB.start([key], {}); }

/* ---------- word-level sync (approximate positions from the printed lines) ---------- */
const WMEM = {};
function wordsFor(page) {
  if (WMEM[page]) return Promise.resolve(WMEM[page]);
  let cached = null;
  try { cached = localStorage.getItem('ratel.w.' + page); } catch (e) { }
  if (cached) { try { WMEM[page] = JSON.parse(cached); return Promise.resolve(WMEM[page]); } catch (e) { } }
  const url = `https://api.quran.com/api/v4/verses/by_page/${page}?words=true&word_fields=line_number&per_page=60&fields=verse_key`;
  return fetch(url).then(r => r.json()).then(d => {
    const out = {};
    (d.verses || []).forEach(v => {
      out[v.verse_key] = (v.words || []).filter(w => (w.char_type_name || 'word') === 'word')
        .map(w => ({ l: w.line_number || 0, t: Math.max(1, (w.text || '').replace(/[^\u0600-\u06FF]/g, '').length) }));
    });
    WMEM[page] = out;
    try { localStorage.setItem('ratel.w.' + page, JSON.stringify(out)); } catch (e) { }
    return out;
  }).catch(() => { WMEM[page] = {}; return {}; });
}
function synthWords(verse) {
  const n = verse[2] || 1, l0 = verse[1][0], l1 = verse[1][1], lines = Math.max(1, l1 - l0 + 1);
  const out = [];
  for (let i = 0; i < n; i++) out.push({ l: l0 + Math.min(lines - 1, Math.floor(i * lines / n)), t: 1 });
  return out;
}
function buildLineIndex(v, wmap) {
  const idx = {};
  v.forEach(verse => {
    const ws = (wmap[verse[0]] && wmap[verse[0]].length) ? wmap[verse[0]] : synthWords(verse);
    ws.forEach((w, i) => {
      const line = w.l || verse[1][0];
      (idx[line] = idx[line] || []).push({ k: verse[0], i: i, t: w.t });
    });
  });
  return idx;
}
function verseWords(verse, wmap) {
  return (wmap[verse[0]] && wmap[verse[0]].length) ? wmap[verse[0]] : synthWords(verse);
}
function wordBoxAt(verse, lineIdx, wmap, idx) {
  const ws = verseWords(verse, wmap || {});
  const w = ws[Math.min(idx, ws.length - 1)];
  if (!w) return null;
  const line = w.l || verse[1][0];
  const onLine = (lineIdx && lineIdx[line]) || [{ k: verse[0], i: idx, t: w.t }];
  const total = onLine.reduce((a, x) => a + x.t, 0) || 1;
  let before = 0, found = false;
  for (const x of onLine) {
    if (x.k === verse[0] && x.i === Math.min(idx, ws.length - 1)) { found = true; break; }
    before += x.t;
  }
  if (!found) before = 0;
  const pad = 0.055, usable = 1 - 2 * pad;
  return {
    top: (lineTop(line) - 0.006) * 100,
    height: (G_PITCH + 0.012) * 100,
    right: (pad + usable * (before / total)) * 100,
    width: usable * (w.t / total) * 100
  };
}
function wordIndexAt(words, pct) {
  if (!words || !words.length) return -1;
  const total = words.reduce((a, x) => a + x.t, 0) || 1;
  let acc = 0;
  for (let i = 0; i < words.length; i++) { acc += words[i].t / total; if (pct <= acc) return i; }
  return words.length - 1;
}
function paintWord(el, verse, lineIdx, wmap, idx) {
  if (!el) return;
  const b = wordBoxAt(verse, lineIdx, wmap, idx);
  if (!b) { el.style.opacity = '0'; return; }
  el.style.opacity = '1';
  el.style.top = b.top + '%'; el.style.height = b.height + '%';
  el.style.right = b.right + '%'; el.style.width = b.width + '%';
}

/* ============ recordings (IndexedDB) ============ */
const REC = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('ratel', 1);
      r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('rec')) db.createObjectStore('rec', { keyPath: 'id' }); };
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async add(rec) { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('rec', 'readwrite'); tx.objectStore('rec').put(rec); tx.oncomplete = () => res(rec); tx.onerror = () => rej(tx.error); }); },
  async all() { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('rec', 'readonly'); const q = tx.objectStore('rec').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); }); },
  async del(id) { const db = await this.open(); return new Promise((res) => { const tx = db.transaction('rec', 'readwrite'); tx.objectStore('rec').delete(id); tx.oncomplete = () => res(); }); },
  async clear() { const db = await this.open(); return new Promise((res) => { const tx = db.transaction('rec', 'readwrite'); tx.objectStore('rec').clear(); tx.oncomplete = () => res(); }); }
};

/* ============ icons ============ */
const IC = {
  back: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  fwd: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M19.1 14.6a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5v.2a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
  eyeoff: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 6.1A10.7 10.7 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a17 17 0 0 1-3.3 3.9M6.3 8A17 17 0 0 0 2 12s3.6 6.5 10 6.5c1.4 0 2.6-.3 3.8-.8"/></svg>',
  home: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M12 6.5C10.4 5 8 4.5 4.5 4.5v13C8 17.5 10.4 18 12 19.5c1.6-1.5 4-2 7.5-2v-13C16 4.5 13.6 5 12 6.5zM12 6.5v13"/></svg>',
  review: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5"/><path d="M12 8v4.5l3 1.8"/></svg>',
  chart: '<svg viewBox="0 0 24 24"><path d="M4 20V9M10 20V4M16 20v-7M22 20H2"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path d="M12 3.5l9 16H3z"/><path d="M12 9v5M12 16.6v.4"/></svg>',
  wifi: '<svg viewBox="0 0 24 24"><path d="M3 8.5a15 15 0 0 1 18 0M6.5 12.5a10 10 0 0 1 11 0M10 16.4a5 5 0 0 1 4 0M12 20h.01M2 2l20 20"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M4 12.5l5.5 5.5L20 6.5"/></svg>',
  micoff: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M9 9v2.5a3 3 0 0 0 4.6 2.5M15 10.5V5.5a3 3 0 0 0-5.7-1.3"/><path d="M5 11a7 7 0 0 0 10.6 6M19 11a7 7 0 0 1-.8 3.2M12 18v3.5"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5"/></svg>',
  repeat: '<svg viewBox="0 0 24 24"><path d="M4 9V7a3 3 0 0 1 3-3h11l-3-3M20 15v2a3 3 0 0 1-3 3H6l3 3"/></svg>'
};

/* ============ components ============ */
function hdr(title, sub, back) {
  return `<div class="hdr">
    ${back ? `<a class="back" href="${back}">${IC.back}</a>` : ''}
    <h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}
  </div>`;
}
function tabs(active) {
  const items = [
    ['home', 'النهاردة', '#/home'], ['book', 'المصحف', '#/page/' + S.todayPage],
    ['review', 'المراجعة', '#/review'], ['chart', 'تقدمي', '#/progress'], ['gear', 'الإعدادات', '#/settings']
  ];
  return `<nav class="tabs"><div class="in">${items.map(([ic, lb, href]) =>
    `<a class="tab ${active === ic ? 'on' : ''}" href="${href}">${IC[ic]}<span>${lb}</span></a>`).join('')}</div></nav>`;
}
function stepsBar(current, labels) {
  const L = labels || ['استماع', 'ترديد', 'تسميع', 'نتيجة'];
  let segs = '';
  for (let i = 1; i <= 4; i++) {
    if (i < current) segs += '<div class="seg done"></div>';
    else if (i === current) segs += `<div class="seg now"><b>${ar(i)}</b></div>`;
    else segs += '<div class="seg future"></div>';
  }
  const labelsHtml = (labels === null) ? '' : `<div class="step-labels">${L.map((l, i) =>
    `<span class="${i + 1 === current ? 'on' : ''}">${l}</span>`).join('')}</div>`;
  return `<div class="steps">${segs}</div>${labelsHtml}`;
}
function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200);
}
function pageBox(page, opts) {
  const o = opts || {};
  const v = verses(page);
  const hl = o.highlight && v[o.highlight - 1] ? v[o.highlight - 1][1] : null;
  const top = hl ? (lineTop(hl[0]) - 0.006) * 100 : 0;
  const hgt = hl ? ((hl[1] - hl[0] + 1) * G_PITCH + 0.012) * 100 : 0;
  return `<div class="pagebox ${o.veiled ? 'veiled' : ''} ${o.big ? 'big' : ''}" id="pagebox">
    <div class="pageinner">
      <img src="${IMG(page)}" alt="صفحة ${ar(page)} من المصحف" id="pageimg"${o.h ? ` style="max-height:${o.h}px"` : ''}>
      ${hl ? `<div class="hl" id="hl" style="top:${top}%;height:${hgt}%;left:3%;right:3%"></div>` : ''}
      <div class="hlw" id="hlw" style="opacity:0"></div>
      ${o.veil ? `<div class="veil">${o.veil}</div>` : ''}
    </div>
    ${o.badge ? `<div class="pgbadge">${o.badge}</div>` : ''}
  </div>`;
}
function playerSync(p, v, o) {
  const opts = o || {};
  let words = {}, lineIdx = null;
  const setWords = (m) => { words = m || {}; lineIdx = buildLineIndex(v, words); };
  wordsFor(p).then(setWords);
  let verse = null;
  const hl = () => $('#hl');
  const hlw = () => $('#hlw');
  const st = () => $('#pstate');
  const bar = () => $('#pbar');
  const paintAyah = (i) => {
    verse = v[i];
    const e = hl();
    if (e && verse) {
      e.style.top = ((lineTop(verse[1][0]) - 0.006) * 100) + '%';
      e.style.height = (((verse[1][1] - verse[1][0] + 1) * G_PITCH + 0.012) * 100) + '%';
    }
    const w = hlw(); if (w) w.style.opacity = '0';
  };
  return {
    onAyah(k, i, r) {
      paintAyah(i);
      const e = st();
      if (e) e.textContent = opts.label ? opts.label(k, i, r) : `الآية ${ar(ayahNo(k))} · التكرار ${ar(r + 1)} من ${ar(opts.repeat || 1)}`;
      if (opts.onAyah) opts.onAyah(k, i, r);
      setPlayIcon(true);
    },
    onTime(t, d) {
      const b = bar(); if (b) b.style.width = (d ? Math.min(100, t / d * 100) : 0) + '%';
      if (opts.onTime) opts.onTime(t, d);
      if (!verse) return;
      if (!lineIdx) return;
      const ws = verseWords(verse, words);
      if (!ws || !ws.length) return;
      paintWord(hlw(), verse, lineIdx, words, wordIndexAt(ws, d ? t / d : 0));
    },
    onAyahEnd(k, i) {
      setPlayIcon(false);
      const w = hlw(); if (w) w.style.opacity = '0';
      const e = st();
      if (e) e.textContent = opts.endLabel ? opts.endLabel(k, i) : `خلصت الآية ${ar(ayahNo(k))} · اضغط ▶ للتالي`;
      if (opts.onAyahEnd) opts.onAyahEnd(k, i);
    },
    onDone() {
      setPlayIcon(false);
      const b = bar(); if (b) b.style.width = '0%';
      const w = hlw(); if (w) w.style.opacity = '0';
      const e = st(); if (e && opts.doneLabel) e.textContent = opts.doneLabel;
      if (opts.onDone) opts.onDone();
    },
    onError() { toast('مفيش نت أو الصوت مش راضي يحمّل'); }
  };
}
function playerBar(title, sub) {
  return `<div class="player">
    <button class="play" id="pp" aria-label="تشغيل">${IC.play}</button>
    <div class="info"><b id="ptitle">${title}</b><div class="bar"><i id="pbar"></i></div><span id="pstate">${sub || ''}</span></div>
    <div class="side"><button class="pill" id="pagain">أعد</button></div>
  </div>`;
}
function setBar(pct) { const b = $('#pbar'); if (b) b.style.width = Math.max(0, Math.min(100, pct)) + '%'; }
function setPlayIcon(playing) { const b = $('#pp'); if (b) b.innerHTML = playing ? IC.pause : IC.play; }

/* ============ router ============ */
const VIEWS = {};
function render() {
  const h = location.hash || '#/home';
  const parts = h.replace(/^#\//, '').split('/');
  const name = parts[0] || 'home';
  const fn = VIEWS[name] || VIEWS.home;
  const r = fn(parts.slice(1));
  const app = $('#app');
  app.innerHTML = r.html;
  window.scrollTo(0, 0);
  if (r.mount) r.mount();
}
window.addEventListener('hashchange', () => { PB.stop(); render(); });
document.addEventListener('DOMContentLoaded', () => {
  if (!location.hash) location.hash = '#/home';
  render();
  window.__r = { PB, REC, render, seedState, get S() { return S; }, get Sess() { return window.Sess || null; } };
});
