/* ختمة — reader */
'use strict';

let R = { page: 1 };
/* waqf signs and silent-letter marks: the font draws them at letter size,
   so we draw them ourselves as small raised marks */
const WQ = { '\u06D6': 'صلى', '\u06D7': 'قلى', '\u06D8': 'م', '\u06D9': 'لا', '\u06DA': 'ج', '\u06E2': 'م' };
function renderWord(text) {
  let out = '', tail = '';
  for (const ch of text) {
    if (WQ[ch]) tail += `<span class="wq">${WQ[ch]}</span>`;
    else if (ch === '\u06DF' || ch === '\u06E0') tail += '<span class="ring"></span>';
    else if (ch === '\u06ED') tail += '<span class="wq" style="top:.55em">م</span>';
    else out += ch;
  }
  return `<span class="w">${out}${tail}</span>`;
}


function viewReader(root, arg) {
  const start = clamp(parseInt(arg, 10) || S.lastPage || 1, 1, 604);
  document.body.classList.toggle('night', !!S.night);

  const wrap = el('div', 'reader');
  wrap.innerHTML = `
    <div class="rbar">
      <div class="row g8">
        <button class="iconbtn" id="rBack" aria-label="رجوع">›</button>
        <div id="rTitle" style="cursor:pointer">
          <div class="t" id="rJuz">الجزء</div>
          <div class="s" id="rSub">سورة · صفحة</div>
        </div>
      </div>
      <div class="row g8">
        <button class="iconbtn" id="rNight" aria-label="الوضع الليلي">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4v16"/></svg>
        </button>
        <button class="iconbtn" id="rBook" aria-label="إشارة مرجعية">
          <svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>
        </button>
      </div>
    </div>
    <div class="page" id="rPage">
      <div class="ph"><span id="rHeadJuz"></span><span id="rHeadSura"></span></div>
      <div class="pb" id="rBody"></div>
      <div class="pf" id="rFoot"></div>
    </div>
    <div class="rfoot">
      <div class="side" id="rPrev">السابق</div>
      <button class="btn gold" id="rDone" style="flex:1;height:46px;border-radius:14px">أتممت الجزء ✓</button>
      <div class="side" id="rNext">التالي</div>
    </div>`;
  root.appendChild(wrap);

  const pageEl = $('#rPage', wrap), bodyEl = $('#rBody', wrap);

  function paint(p) {
    p = clamp(p, 1, 604);
    R.page = p; S.lastPage = p; save();
    const pg = Q.byPage[p];
    const juz = pg.juz[0] || '';
    const surah = surahName(pg.s[0]);
    $('#rJuz', wrap).textContent = 'صفحة ' + ar(p);
    $('#rSub', wrap).textContent = 'الجزء ' + ar(juz) + ' · ' + surah;
    $('#rHeadJuz', wrap).textContent = 'الجزء ' + ar(juz);
    $('#rHeadSura', wrap).textContent = pg.s.map(s => surahName(s)).join(' · ');
    $('#rFoot', wrap).textContent = ar(p);

    // the page is the printed mushaf page, displayed as printed
    const src = 'pages/' + String(p).padStart(3, '0') + '.png';
    pageEl.classList.add('imgmode');
    bodyEl.innerHTML = `<img class="pgimg" src="${src}" alt="صفحة ${ar(p)}">`;
    [p - 1, p + 1].forEach(n => { if (n >= 1 && n <= 604) { const i = new Image(); i.src = 'pages/' + String(n).padStart(3, '0') + '.png'; } });
    logPage(p);
    pageEl.classList.remove('turn'); void pageEl.offsetWidth; pageEl.classList.add('turn');
    const bm = S.bookmark === p;
    $('#rBook', wrap).style.background = bm ? 'rgba(198,161,91,.28)' : '';
  }

  function fit() {
    const lines = [...bodyEl.children];
    if (!lines.length) return;
    const avail = bodyEl.clientHeight;
    bodyEl.style.justifyContent = lines.length < 12 ? 'space-around' : 'space-between';
    // one type size for the whole mushaf: derived from the page width so a
    // 15-line page fills the paper exactly like the printed page does
    let fs = clamp(Math.round(bodyEl.clientWidth / 18.8), 15, 26);
    bodyEl.style.fontSize = fs + 'px';
    // shrink until no line overflows horizontally
    for (let guard = 0; guard < 14; guard++) {
      const over = lines.some(l => l.scrollWidth > bodyEl.clientWidth + 1);
      const tooTall = bodyEl.scrollHeight > avail + 1;
      if (!over && !tooTall) break;
      fs -= 1; if (fs < 10) break;
      bodyEl.style.fontSize = fs + 'px';
    }
  }

  $('#rBack', wrap).onclick = () => { location.hash = '#/home'; };
  $('#rPrev', wrap).onclick = () => paint(R.page - 1);
  $('#rNext', wrap).onclick = () => paint(R.page + 1);
  $('#rDone', wrap).onclick = () => {
    const j = Q.byPage[R.page].juz[0];
    logJuz(j);
    // keep any group khatma in sync: my reserved juz becomes done
    S.khatmas.forEach(k => { if (k.juz[j] && k.juz[j].by === 'me') k.juz[j].status = 'done'; });
    save();
    toast('تم إتمام الجزء ' + ar(j) + ' — تقبّل الله');
  };
  $('#rNight', wrap).onclick = () => {
    S.night = !S.night; save();
    document.body.classList.toggle('night', S.night);
  };
  $('#rBook', wrap).onclick = () => {
    S.bookmark = S.bookmark === R.page ? null : R.page; save();
    $('#rBook', wrap).style.background = S.bookmark ? 'rgba(198,161,91,.28)' : '';
    toast(S.bookmark ? 'أُضيفت إشارة مرجعية' : 'أُزيلت الإشارة');
  };
  $('#rTitle', wrap).onclick = () => openJump(paint);

  // tap zones + swipe
  let sx = 0, sy = 0, moved = false;
  pageEl.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; moved = false; }, { passive: true });
  pageEl.addEventListener('touchmove', e => { if (Math.abs(e.touches[0].clientX - sx) > 8) moved = true; }, { passive: true });
  pageEl.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 55) { dx > 0 ? paint(R.page - 1) : paint(R.page + 1); return; }
    if (moved) return;
    const r = pageEl.getBoundingClientRect();
    const x = e.changedTouches[0].clientX - r.left;
    if (x < r.width * 0.32) paint(R.page + 1);
    else if (x > r.width * 0.68) paint(R.page - 1);
  });
  document.onkeydown = e => {
    if (currentTab !== 'read') return;
    if (e.key === 'ArrowLeft') paint(R.page + 1);
    if (e.key === 'ArrowRight') paint(R.page - 1);
  };

  paint(start);
  requestAnimationFrame(() => paint(R.page));
}

/* jump sheet: juz + surah */
function openJump(paint) {
  let sh = $('#jump');
  if (sh) sh.remove();
  sh = el('div', 'sheet open');
  sh.id = 'jump';
  const juzs = [...Array(30)].map((_, i) => i + 1);
  sh.innerHTML = `<div class="bd"></div><div class="pn">
      <div class="row sp" style="margin-bottom:10px"><h3 style="margin:0">الانتقال إلى</h3><div class="chip" id="jClose">إغلاق</div></div>
      <div class="semi mid" style="margin:6px 0 8px">الأجزاء</div>
      <div class="grid30">${juzs.map(j => `<div class="jz" data-juz="${j}">${ar(j)}</div>`).join('')}</div>
      <div class="semi mid" style="margin:16px 0 4px">السور</div>
      <div id="suras">${Q.chapters.map(c => `<div class="item" data-page="${c.pages[0]}"><span>${c.name}</span><span class="tiny muted">صفحة ${ar(c.pages[0])}</span></div>`).join('')}</div>
    </div>`;
  document.body.appendChild(sh);
  sh.querySelector('#jClose').onclick = () => sh.remove();
  sh.querySelector('.bd').onclick = () => sh.remove();
  sh.querySelectorAll('[data-juz]').forEach(b => b.onclick = () => {
    const j = +b.dataset.juz;
    const pg = Q.pages.find(p => p.juz.includes(j));
    sh.remove(); if (pg) paint(pg.p);
  });
  sh.querySelectorAll('[data-page]').forEach(b => b.onclick = () => {
    const p = +b.dataset.page; sh.remove(); paint(p);
  });
}
